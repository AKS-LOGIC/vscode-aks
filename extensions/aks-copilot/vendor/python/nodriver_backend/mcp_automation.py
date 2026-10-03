#!/usr/bin/env python3
"""Stdio MCP server exposing nodriver browser-automation tools.

This is the nodriver alternative to the Patchright-backed ``kilo-patchright``
server. It drives the same system Chrome the search tab protocol uses, but keeps
a persistent tab plus stable ``data-nd-ref`` element refs so the model can run
look-think-act flows.

Tool ids are ``kilo-nodriver_<name>`` once registered.
"""

from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from nodriver_backend.actions import Actions  # noqa: E402
from nodriver_backend.browser import TabProtocol  # noqa: E402
from nodriver_backend.mcp import Server, Tool, obj  # noqa: E402

SERVER_NAME = "kilo-nodriver"
VERSION = "0.1.0"

INSTRUCTIONS = (
    "Browser automation is provided by this server's tools (kilo-nodriver_*). "
    "Call browser_navigate to open a page, then browser_snapshot to get the page text and numbered element refs (r1, r2, ...); "
    "use browser_click / browser_type / browser_hover / browser_press / browser_select with those refs. "
    "Refs go stale after navigation or a re-render — re-run browser_snapshot before acting on an old ref. "
    "A click result with hit:false means the point was covered; re-snapshot and try again. "
    "Searches and page loads can be slow; browser_wait blocks until a selector or text appears."
)


def _flag(name: str, default: bool = False) -> bool:
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def build_protocol() -> TabProtocol:
    return TabProtocol(
        headless=_flag("AKS_NODRIVER_HEADLESS", False),
        chrome_path=os.environ.get("AKS_NODRIVER_CHROME_PATH") or None,
        profile_dir=os.environ.get("AKS_NODRIVER_PROFILE_DIR") or None,
        sandbox=_flag("AKS_NODRIVER_SANDBOX", True),
        lang=os.environ.get("AKS_NODRIVER_LANG", "en-US"),
    )


def main() -> None:
    server = Server(SERVER_NAME, VERSION, INSTRUCTIONS)
    protocol = build_protocol()
    actions = Actions(protocol)

    def register(name: str, description: str, properties: dict, required: list[str], handler) -> None:
        server.add(Tool(name=name, description=description, input_schema=obj(properties, required), handler=handler))

    register(
        "browser_navigate",
        "Navigate the browser to a URL and wait for the page to settle.",
        {"url": {"type": "string", "description": "Absolute URL to open."}},
        ["url"],
        lambda a: actions.navigate(str(a["url"])),
    )
    register(
        "browser_snapshot",
        "Return the visible page text and a table of interactive elements with stable refs (r1, r2, ...).",
        {},
        [],
        lambda a: actions.snapshot(),
    )
    register("browser_state", "Cheap current URL/title/scroll state without mutating the DOM.", {}, [], lambda a: actions.state())
    register(
        "browser_click",
        "Click the element identified by a ref from the latest snapshot.",
        {"ref": {"type": "string"}},
        ["ref"],
        lambda a: actions.click(str(a["ref"])),
    )
    register(
        "browser_type",
        "Clear a field and type text into it (dispatches input+change so React/Vue notice).",
        {"ref": {"type": "string"}, "text": {"type": "string"}},
        ["ref", "text"],
        lambda a: actions.type_text(str(a["ref"]), str(a["text"])),
    )
    register(
        "browser_hover",
        "Move the mouse to the element's centre, triggering hover styles and mouseover events.",
        {"ref": {"type": "string"}},
        ["ref"],
        lambda a: actions.hover(str(a["ref"])),
    )
    register(
        "browser_press",
        "Send a keyboard key (Enter, Tab, Escape, ArrowDown, a single character, ...). Optionally focus a ref first.",
        {"key": {"type": "string"}, "ref": {"type": "string"}},
        ["key"],
        lambda a: actions.press(str(a["key"]), str(a["ref"]) if a.get("ref") else None),
    )
    register(
        "browser_select",
        "Select an option in a <select> by value/text or by zero-based index.",
        {"ref": {"type": "string"}, "value": {"type": "string"}, "index": {"type": "number"}},
        ["ref"],
        lambda a: actions.select(str(a["ref"]), a.get("value"), a.get("index")),
    )
    register(
        "browser_scroll",
        "Scroll the viewport up or down.",
        {
            "direction": {"type": "string", "enum": ["up", "down"]},
            "pixels": {"type": "number"},
        },
        [],
        lambda a: actions.scroll(str(a.get("direction", "down")), int(a.get("pixels", 400))),
    )
    register("browser_back", "Go back in history.", {}, [], lambda a: actions.back())
    register("browser_forward", "Go forward in history.", {}, [], lambda a: actions.forward())
    register("browser_reload", "Reload the current page.", {}, [], lambda a: actions.reload())
    register(
        "browser_wait",
        "Block until a CSS selector exists or a text string appears on the page.",
        {
            "selector": {"type": "string"},
            "text": {"type": "string"},
            "timeout": {"type": "number", "description": "Seconds to wait (default 30)."},
        },
        [],
        lambda a: actions.wait(a.get("selector"), a.get("text"), float(a.get("timeout", 30))),
    )
    register(
        "browser_eval",
        "Escape hatch: evaluate one JavaScript expression and return its JSON value.",
        {"expression": {"type": "string"}},
        ["expression"],
        lambda a: actions.evaluate(str(a["expression"])),
    )
    register(
        "browser_screenshot",
        "Save a PNG screenshot of the viewport (or the full page).",
        {"path": {"type": "string"}, "full": {"type": "boolean"}},
        [],
        lambda a: actions.screenshot(a.get("path"), bool(a.get("full", False))),
    )
    register("browser_tabs", "List every open tab.", {}, [], lambda a: actions.tabs())
    register(
        "browser_close_tab",
        "Close a tab by its zero-based index (index 0, the persistent tab, is refused).",
        {"index": {"type": "number"}},
        ["index"],
        lambda a: actions.close_tab(int(a["index"])),
    )
    register("browser_cleanup", "Close every tab except the persistent one.", {}, [], lambda a: actions.cleanup())

    server.run()


if __name__ == "__main__":
    main()
