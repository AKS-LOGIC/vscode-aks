"""Browser-automation primitives over nodriver.

This is the tool surface exposed by ``mcp_automation.py``. It deliberately
mirrors the ``nodriver-browser`` skill (the internet skill vendored under
``.agents/skills/nodriver-browser``): a snapshot assigns stable ``data-nd-ref``
attributes, and click/type/hover/press resolve those refs back to selectors.

Honest reporting is the rule: a click reports whether the point actually hit the
element, ``wait`` reports that it timed out instead of pretending success, and a
stale ref returns ``ref no longer in DOM`` rather than clicking something else.
"""

from __future__ import annotations

import asyncio
import json
import os
import time
from typing import Any

from .browser import TabProtocol, js, page_tabs

__all__ = ["Actions", "SNAPSHOT_JS"]


def _js_string(value: str) -> str:
    return json.dumps(value)


# Assigns a stable [data-nd-ref="rN"] to every interactive element and returns
# the page text plus the ref table. Mirrors the skill's lib/snapshot.py.
SNAPSHOT_JS = r"""
(function () {
  var SELECTOR = [
    "a[href]", "button", "input", "select", "textarea",
    "[role=button]", "[role=link]", "[role=tab]", "[role=menuitem]",
    "[contenteditable=true]", "[onclick]"
  ].join(",");
  var nodes = Array.prototype.slice.call(document.querySelectorAll(SELECTOR));
  var refs = [];
  var index = 0;
  function visible(el) {
    var r = el.getBoundingClientRect();
    var style = window.getComputedStyle(el);
    return r.width > 0 && r.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  }
  function label(el) {
    return (el.getAttribute("aria-label") || el.getAttribute("placeholder") ||
      el.getAttribute("name") || el.getAttribute("title") ||
      (el.innerText || el.textContent || "")).replace(/\s+/g, " ").trim().slice(0, 120);
  }
  for (var i = 0; i < nodes.length; i++) {
    var el = nodes[i];
    if (el.getAttribute("data-nd-ref")) continue;
    index += 1;
    var ref = "r" + index;
    el.setAttribute("data-nd-ref", ref);
    var r = el.getBoundingClientRect();
    refs.push({
      ref: ref,
      tag: (el.tagName || "").toLowerCase(),
      type: el.getAttribute("type") || null,
      name: label(el),
      visible: visible(el),
      disabled: el.disabled === true,
      bbox: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
    });
  }
  return {
    url: location.href,
    title: document.title,
    text: (document.body ? (document.body.innerText || "") : "").slice(0, 8000),
    refs: refs
  };
})()
"""


class Actions:
    """Stateful action handler bound to one :class:`TabProtocol`."""

    def __init__(self, protocol: TabProtocol) -> None:
        self.protocol = protocol
        self.refs: dict[str, str] = {}

    # -- helpers -----------------------------------------------------------

    def selector_for(self, ref: str) -> str:
        ref = (ref or "").strip()
        selector = self.refs.get(ref)
        if not selector:
            raise ValueError(f"no snapshot yet, or unknown ref '{ref}' — run browser_snapshot first")
        return selector

    async def _tab(self):
        return await self.protocol.ensure()

    async def _run(self, ref: str, expression: str) -> Any:
        selector = self.selector_for(ref)
        return await js(await self._tab(), expression.replace("__SELECTOR__", _js_string(selector)))

    # -- navigation --------------------------------------------------------

    async def navigate(self, url: str) -> dict:
        tab = await self.protocol.navigate(url)
        await asyncio.sleep(0.6)
        return await self.state(_tab=tab)

    async def back(self) -> dict:
        tab = await self._tab()
        await tab.back()
        await asyncio.sleep(0.4)
        return await self.state()

    async def forward(self) -> dict:
        tab = await self._tab()
        await tab.forward()
        await asyncio.sleep(0.4)
        return await self.state()

    async def reload(self) -> dict:
        tab = await self._tab()
        await tab.reload()
        await asyncio.sleep(0.6)
        return await self.state()

    async def state(self, _tab: Any = None) -> dict:
        data = await self.protocol.current_state()
        data["refs_known"] = len(self.refs)
        return data

    async def snapshot(self) -> dict:
        tab = await self._tab()
        data = await js(tab, SNAPSHOT_JS)
        if not isinstance(data, dict):
            return {"url": "", "title": "", "text": "", "refs": [], "error": "snapshot failed"}
        self.refs = {entry["ref"]: f'[data-nd-ref="{entry["ref"]}"]' for entry in data.get("refs", [])}
        data["refs_known"] = len(self.refs)
        data["tabs_open"] = len(page_tabs(self.protocol._browser))
        return data

    # -- interaction -------------------------------------------------------

    async def click(self, ref: str) -> dict:
        result = await self._run(
            ref,
            r"""
(function () {
  var el = document.querySelector(__SELECTOR__);
  if (!el) return { ok: false, error: "ref no longer in DOM" };
  el.scrollIntoView({ block: "center", inline: "center" });
  var r = el.getBoundingClientRect();
  var x = r.left + r.width / 2, y = r.top + r.height / 2;
  var top = document.elementFromPoint(x, y);
  var hit = !!(top && (el === top || el.contains(top) || top.contains(el)));
  el.click();
  return { ok: true, hit: hit, blocker: hit ? null : (top ? (top.tagName || "").toLowerCase() : null) };
})()
""",
        )
        if isinstance(result, dict) and result.get("ok") and not result.get("hit"):
            result["note"] = f"clicked but the point was covered by <{result.get('blocker')}>"
        return result if isinstance(result, dict) else {"ok": False, "error": str(result)}

    async def type_text(self, ref: str, text: str) -> dict:
        result = await self._run(
            ref,
            r"""
(function () {
  var el = document.querySelector(__SELECTOR__);
  if (!el) return { ok: false, error: "ref no longer in DOM" };
  el.focus();
  var value = __TEXT__;
  if (el.isContentEditable) {
    el.textContent = value;
  } else if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
    var proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    var setter = Object.getOwnPropertyDescriptor(proto, "value").set;
    setter.call(el, value);
  } else {
    return { ok: false, error: "element is not an input, textarea, or contenteditable" };
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return { ok: true, value: (el.value !== undefined ? el.value : el.textContent) };
})()
""".replace("__TEXT__", _js_string(text)),
        )
        return result if isinstance(result, dict) else {"ok": False, "error": str(result)}

    async def hover(self, ref: str) -> dict:
        selector = self.selector_for(ref)
        tab = await self._tab()
        point = await js(
            tab,
            f"""
(function () {{
  var el = document.querySelector({_js_string(selector)});
  if (!el) return null;
  el.scrollIntoView({{ block: "center" }});
  var r = el.getBoundingClientRect();
  return {{ x: r.left + r.width / 2, y: r.top + r.height / 2 }};
}})()
""",
        )
        if not isinstance(point, dict):
            return {"ok": False, "error": "ref no longer in DOM"}
        await tab.mouse_move(point["x"], point["y"])
        return {"ok": True, "x": point["x"], "y": point["y"]}

    async def select(self, ref: str, value: str | None = None, index: int | None = None) -> dict:
        by_index = "true" if index is not None else "false"
        wanted = _js_string(value if value is not None else "")
        idx = int(index or 0)
        result = await self._run(
            ref,
            f"""
(function () {{
  var el = document.querySelector(__SELECTOR__);
  if (!el || el.tagName !== "SELECT") return {{ ok: false, error: "ref is not a <select>" }};
  var byIndex = {by_index}, wanted = {wanted}, idx = {idx};
  var option = null;
  if (byIndex) option = el.options[idx];
  else {{
    for (var i = 0; i < el.options.length; i++) {{
      var o = el.options[i];
      if (o.value === wanted || (o.textContent || "").trim() === wanted) {{ option = o; break; }}
    }}
  }}
  if (!option) return {{ ok: false, error: "option not found" }};
  el.value = option.value;
  el.dispatchEvent(new Event("change", {{ bubbles: true }}));
  return {{ ok: true, value: el.value }};
}})()
""",
        )
        return result if isinstance(result, dict) else {"ok": False, "error": str(result)}

    async def press(self, key: str, ref: str | None = None) -> dict:
        if ref:
            await self.hover(ref)
        from nodriver import cdp

        tab = await self._tab()
        key = key or ""
        code, vk = _key_meta(key)
        for kind in ("keyDown", "keyUp"):
            await tab.send(
                cdp.input_.dispatch_key_event(
                    kind,
                    key=key,
                    code=code,
                    windows_virtual_key_code=vk,
                    native_virtual_key_code=vk,
                    text=key if kind == "keyDown" and len(key) == 1 else None,
                )
            )
        return {"ok": True, "key": key}

    async def scroll(self, direction: str = "down", pixels: int = 400) -> dict:
        tab = await self._tab()
        await js(
            tab,
            f"window.scrollBy({{top: {int(pixels) * (-1 if direction == 'up' else 1)}, behavior: 'smooth'}}), true",
        )
        await asyncio.sleep(0.3)
        offset = await js(tab, "({x: window.scrollX, y: window.scrollY})")
        return {"ok": True, "direction": direction, "offset": offset}

    async def wait(self, selector: str | None = None, text: str | None = None, timeout: float = 30.0) -> dict:
        tab = await self._tab()
        deadline = time.monotonic() + max(0.1, timeout)
        while time.monotonic() < deadline:
            if text:
                found = await js(
                    tab,
                    f"document.body && (document.body.innerText || '').indexOf({_js_string(text)}) !== -1",
                )
            else:
                found = await js(tab, f"!!document.querySelector({_js_string(selector or 'body')})")
            if found is True:
                return {"ok": True, "found": True}
            await asyncio.sleep(0.25)
        return {"ok": False, "found": False, "error": "timed out waiting for the condition"}

    async def evaluate(self, expression: str) -> dict:
        tab = await self._tab()
        value = await js(tab, expression)
        return {"ok": True, "value": value}

    async def screenshot(self, path: str | None = None, full: bool = False) -> dict:
        tab = await self._tab()
        target = path or os.path.join(os.path.dirname(self.protocol.profile_dir), "last.png")
        os.makedirs(os.path.dirname(target), exist_ok=True)
        saved = await tab.save_screenshot(target, format="png", full_page=full)
        return {"ok": True, "path": saved}

    # -- tabs --------------------------------------------------------------

    async def tabs(self) -> dict:
        return {"ok": True, "tabs": await self.protocol.list_tabs()}

    async def close_tab(self, index: int) -> dict:
        tabs = await self.protocol.list_tabs()
        if index == 0:
            return {"ok": False, "error": "refusing to close the persistent tab (index 0)"}
        match = next((t for t in tabs if t["index"] == index), None)
        if match is None:
            return {"ok": False, "error": f"no tab at index {index}"}
        tab = page_tabs(self.protocol._browser)[index]
        await self.protocol.close_tab(tab)
        return {"ok": True, "closed": index}

    async def cleanup(self) -> dict:
        await self.protocol.ensure()
        tabs = page_tabs(self.protocol._browser)
        persistent = self.protocol._persistent_id
        closed = 0
        for tab in tabs:
            tid = getattr(tab, "target_id", None)
            if tid and persistent and str(tid) == str(persistent):
                continue
            await self.protocol.close_tab(tab)
            closed += 1
        return {"ok": True, "closed": closed}


_KEYCODES = {
    "Enter": ("Enter", 13),
    "Tab": ("Tab", 9),
    "Escape": ("Escape", 27),
    "Backspace": ("Backspace", 8),
    "ArrowUp": ("ArrowUp", 38),
    "ArrowDown": ("ArrowDown", 40),
    "ArrowLeft": ("ArrowLeft", 37),
    "ArrowRight": ("ArrowRight", 39),
    " ": ("Space", 32),
}


def _key_meta(key: str) -> tuple[str | None, int | None]:
    if key in _KEYCODES:
        return _KEYCODES[key]
    if len(key) == 1:
        upper = key.upper()
        return ("Key" + upper, ord(upper))
    return (None, None)
