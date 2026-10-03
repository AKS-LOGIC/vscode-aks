"""Owns the browser and the persistent tab — the nodriver "tab protocol".

Exactly one Chrome/Chromium (preferring the user's installed system browser) is
launched per process, and exactly one *persistent* tab is tracked by its CDP
``target_id`` rather than by list position, so a site opening a popup or a
``target=_blank`` link cannot silently swap the tab out from under us.

The public surface is deliberately small and synchronous-looking: every method
is an ``async def`` that lazily launches the browser on first use.

Design notes (learned the hard way, see ``vendor/README.md``):

* ``tab.evaluate`` only returns plain data when the expression itself
  serializes; ``js()`` wraps everything in ``JSON.stringify`` and unwraps it,
  which also turns thrown exceptions into a readable ``{"_js_error": ...}``
  instead of crashing the tool.
* ``browser.tabs`` can report the same target twice across a re-attach; tabs are
  deduplicated by ``target_id``.
* A scratch tab is always closed in a ``finally`` block, and a failed close is
  never allowed to fail the caller's result.
"""

from __future__ import annotations

import asyncio
import os
import sys
import time
from pathlib import Path
from typing import Any, Optional

__all__ = [
    "BrowserError",
    "ChromeNotFound",
    "TabProtocol",
    "default_profile_dir",
    "find_chrome",
    "page_tabs",
]

CACHE_DIR_ENV = "AKS_NODRIVER_CACHE_DIR"
CHROME_PATH_ENV = "AKS_NODRIVER_CHROME_PATH"


class BrowserError(RuntimeError):
    """Raised when the browser cannot be launched or driven."""


class ChromeNotFound(BrowserError):
    """Raised when no Chrome/Chromium executable can be found."""


def _cache_root() -> str:
    override = os.environ.get(CACHE_DIR_ENV)
    if override:
        return override
    base = os.environ.get("XDG_CACHE_HOME") or os.path.join(os.path.expanduser("~"), ".cache")
    return os.path.join(base, "aks-copilot", "nodriver")


def default_profile_dir() -> str:
    """Persistent profile so logins and a warm cookie jar survive restarts.

    Anti-bot walls (Google, Cloudflare) treat a cold profile far more harshly
    than a warm one, so the profile is deliberately persistent and lives outside
    the workspace.
    """
    return os.path.join(_cache_root(), "profile")


def find_chrome() -> Optional[str]:
    """Return the system Chrome/Chromium executable, if one is installed."""
    override = os.environ.get(CHROME_PATH_ENV)
    if override and os.path.exists(override):
        return override
    try:
        from nodriver.core.config import find_chrome_executable

        found = find_chrome_executable()
        return str(found) if found else None
    except Exception:
        return None


def _target_id(tab: Any) -> Optional[str]:
    tid = getattr(tab, "target_id", None)
    if tid:
        return str(tid)
    target = getattr(tab, "target", None)
    tid = getattr(target, "target_id", None)
    return str(tid) if tid else None


def page_tabs(browser: Any) -> list:
    """All page targets, deduplicated by ``target_id`` (nodriver may repeat)."""
    seen: set[str] = set()
    out: list = []
    for tab in browser.tabs:
        if getattr(tab, "type_", None) not in (None, "page"):
            continue
        tid = _target_id(tab)
        if tid is not None:
            if tid in seen:
                continue
            seen.add(tid)
        out.append(tab)
    return out


class TabProtocol:
    """Launch (or attach to) one Chrome and own one persistent tab."""

    def __init__(
        self,
        *,
        headless: bool = True,
        chrome_path: Optional[str] = None,
        profile_dir: Optional[str] = None,
        sandbox: bool = True,
        lang: str = "en-US",
        extra_args: Optional[list[str]] = None,
    ) -> None:
        self.headless = headless
        self.chrome_path = chrome_path
        self.profile_dir = profile_dir or default_profile_dir()
        self.sandbox = sandbox
        self.lang = lang
        self.extra_args = list(extra_args or [])
        self._browser: Any = None
        self._persistent: Any = None
        self._persistent_id: Optional[str] = None
        self._lock = asyncio.Lock()

    # -- lifecycle ---------------------------------------------------------

    @property
    def launched(self) -> bool:
        return self._browser is not None and not getattr(self._browser, "stopped", True)

    async def ensure(self) -> Any:
        """Launch the browser and resolve the persistent tab, once."""
        async with self._lock:
            if self.launched and self._persistent is not None:
                return self._persistent
            if not self.launched:
                await self._launch_locked()
            await self._resolve_persistent_locked()
            assert self._persistent is not None
            return self._persistent

    async def _launch_locked(self) -> None:
        import nodriver as uc

        chrome = self.chrome_path or find_chrome()
        if not chrome:
            raise ChromeNotFound(
                "No Chrome or Chromium executable was found. Install Google Chrome, "
                "or set AKS_NODRIVER_CHROME_PATH to the executable."
            )
        Path(self.profile_dir).mkdir(parents=True, exist_ok=True)
        config = uc.Config(
            user_data_dir=self.profile_dir,
            headless=self.headless,
            browser_executable_path=chrome,
            sandbox=self.sandbox,
            lang=self.lang,
            browser_args=self.extra_args,
        )
        try:
            self._browser = await uc.start(config)
        except Exception as error:  # pragma: no cover - environment dependent
            raise BrowserError(f"could not launch {chrome}: {error}") from error

    async def _refresh(self) -> None:
        browser = self._browser
        if browser is None:
            return
        refresh = getattr(browser, "update_targets", None) or getattr(browser, "_update_targets", None)
        if refresh is not None:
            try:
                await refresh()
            except Exception:
                pass

    async def _resolve_persistent_locked(self) -> None:
        browser = self._browser
        await self._refresh()
        tabs = page_tabs(browser)
        # Prefer the tab we already pinned, then the oldest page tab.
        if self._persistent_id is not None:
            for tab in tabs:
                if _target_id(tab) == self._persistent_id:
                    self._persistent = tab
                    return
        if tabs:
            chosen = tabs[0]
        else:
            chosen = await browser.get("about:blank")
            await self._refresh()
            tabs = page_tabs(browser)
            chosen = tabs[0] if tabs else chosen
        self._persistent = chosen
        self._persistent_id = _target_id(chosen)

    async def stop(self) -> None:
        browser = self._browser
        self._browser = None
        self._persistent = None
        self._persistent_id = None
        if browser is None:
            return
        try:
            stop = getattr(browser, "stop", None)
            if stop is not None:
                result = stop()
                if asyncio.iscoroutine(result):
                    await result
        except Exception:
            pass

    # -- navigation --------------------------------------------------------

    async def navigate(self, url: str, *, new_tab: bool = False) -> Any:
        """Navigate the persistent tab (or open a scratch tab) to ``url``."""
        if new_tab:
            browser = self._browser
            if browser is None:
                await self.ensure()
                browser = self._browser
            return await browser.get(url, new_tab=True)
        tab = await self.ensure()
        from nodriver import cdp

        await tab.send(cdp.page.navigate(url))
        await tab.sleep(0.75)
        return tab

    async def open_scratch(self, url: str = "about:blank") -> Any:
        """Open a new tab that the caller closes when done (never the human's)."""
        browser = self._browser
        if browser is None:
            await self.ensure()
            browser = self._browser
        return await browser.get(url, new_tab=True)

    async def close_tab(self, tab: Any, timeout: float = 8.0) -> None:
        """Best-effort scratch-tab close; a failure must not fail the caller."""
        if tab is None:
            return
        try:
            await asyncio.wait_for(tab.close(), timeout=timeout)
        except Exception:
            pass

    async def list_tabs(self) -> list[dict]:
        await self.ensure()
        await self._refresh()
        out = []
        for index, tab in enumerate(page_tabs(self._browser)):
            title = await js(tab, "document.title")
            url = getattr(tab, "url", None)
            if not url:
                url = await js(tab, "location.href")
            out.append(
                {
                    "index": index,
                    "url": url,
                    "title": title if isinstance(title, str) else "",
                    "target_id": _target_id(tab),
                    "is_persistent": _target_id(tab) == self._persistent_id,
                }
            )
        return out

    async def current_state(self) -> dict:
        tab = await self.ensure()
        data = await js(
            tab,
            "({url: location.href, title: document.title, "
            "scroll: {x: window.scrollX, y: window.scrollY, "
            "height: document.documentElement.scrollHeight}})",
        )
        if not isinstance(data, dict):
            data = {"url": getattr(tab, "url", None), "title": ""}
        data["tabs_open"] = len(page_tabs(self._browser))
        return data


def elapsed_ms(started: float) -> int:
    return int((time.monotonic() - started) * 1000)


async def js(tab: Any, expression: str) -> Any:
    """Run JS and return plain Python data.

    Wraps the expression in ``JSON.stringify`` so nodriver returns a string we
    can ``json.loads`` — this avoids the RemoteObject envelope and turns thrown
    JS into an ``{"_js_error": ...}`` dict instead of an exception.
    """
    import json

    try:
        raw = await tab.evaluate(f"JSON.stringify({expression})")
    except Exception as error:
        return {"_js_error": f"{type(error).__name__}: {error}"}
    if raw is None:
        return None
    if isinstance(raw, str):
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return raw
    if isinstance(raw, (int, float, bool, list, dict)):
        return raw
    return {"_js_unserializable": str(raw)[:500]}


async def evaluate(tab: Any, expression: str) -> Any:
    """Alias for :func:`js` kept for readability at call sites."""
    return await js(tab, expression)
