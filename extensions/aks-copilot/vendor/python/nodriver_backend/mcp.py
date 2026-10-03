"""Minimal stdio MCP server framework (JSON-RPC 2.0, newline-delimited).

No MCP SDK dependency: the stdio transport is newline-delimited JSON-RPC 2.0,
which is small enough to implement directly and keeps the vendored footprint to
nodriver plus its dependencies (see ``mcp-server.ts`` for the TypeScript twin).

The whole server runs on ONE asyncio event loop. That is load-bearing: a
nodriver browser binds its CDP connection to the loop that created it, so a
per-request ``asyncio.run`` would hang. stdin is read in the default executor so
the loop stays alive between requests.
"""

from __future__ import annotations

import asyncio
import json
import sys
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable

PROTOCOL_VERSION = "2024-11-05"


@dataclass
class Tool:
    name: str
    description: str
    input_schema: dict[str, Any]
    handler: Callable[[dict[str, Any]], Awaitable[Any]]
    annotations: dict[str, Any] = field(default_factory=dict)

    def definition(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "description": self.description,
            "inputSchema": self.input_schema,
            **({"annotations": self.annotations} if self.annotations else {}),
        }


class Server:
    def __init__(self, name: str, version: str, instructions: str = "") -> None:
        self.name = name
        self.version = version
        self.instructions = instructions
        self.tools: dict[str, Tool] = {}

    def add(self, tool: Tool) -> None:
        self.tools[tool.name] = tool

    async def handle(self, message: dict[str, Any]) -> dict[str, Any] | None:
        method = message.get("method")
        request_id = message.get("id")
        if method == "initialize":
            return _result(
                request_id,
                {
                    "protocolVersion": PROTOCOL_VERSION,
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": self.name, "version": self.version},
                    **({"instructions": self.instructions} if self.instructions else {}),
                },
            )
        if isinstance(method, str) and method.startswith("notifications/"):
            return None
        if method == "ping":
            return _result(request_id, {})
        if method == "tools/list":
            return _result(request_id, {"tools": [tool.definition() for tool in self.tools.values()]})
        if method != "tools/call":
            return _failure(request_id, -32601, f"Method not found: {method}")

        params = message.get("params") or {}
        tool = self.tools.get(params.get("name"))
        if tool is None:
            return _failure(request_id, -32602, f"Unknown tool: {params.get('name')}")
        arguments = params.get("arguments") or {}
        try:
            value = await tool.handler(arguments if isinstance(arguments, dict) else {})
            text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, default=str)
            return _result(request_id, {"content": [{"type": "text", "text": text}]})
        except Exception as error:  # noqa: BLE001 - surfaced to the model
            return _result(
                request_id,
                {"content": [{"type": "text", "text": f"{type(error).__name__}: {error}"}], "isError": True},
            )

    async def serve(self) -> None:
        import threading

        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[str | None] = asyncio.Queue()

        def reader() -> None:
            # A daemon thread so a SIGTERM/unwind never blocks on a stdin read;
            # the normal client disconnect still delivers the EOF sentinel.
            try:
                for line in sys.stdin:
                    loop.call_soon_threadsafe(queue.put_nowait, line)
            except Exception:
                pass
            loop.call_soon_threadsafe(queue.put_nowait, None)

        threading.Thread(target=reader, name="mcp-stdin", daemon=True).start()
        while True:
            line = await queue.get()
            if line is None:
                break
            line = line.strip()
            if not line:
                continue
            try:
                message = json.loads(line)
            except json.JSONDecodeError:
                continue
            response = await self.handle(message)
            if response is not None:
                sys.stdout.write(json.dumps(response, ensure_ascii=False) + "\n")
                sys.stdout.flush()

    def run(self) -> None:
        # Convert termination signals into a normal unwinding so nodriver's
        # atexit hook runs and stops the Chrome process. A bare SIGTERM would
        # exit without atexit and orphan the browser.
        import signal

        def _terminate(_signum: int, _frame: object) -> None:
            raise SystemExit(0)

        for sig in (signal.SIGTERM, signal.SIGINT):
            try:
                signal.signal(sig, _terminate)
            except (ValueError, OSError):
                pass
        try:
            asyncio.run(self.serve())
        except (KeyboardInterrupt, SystemExit):
            pass


def _result(request_id: Any, value: Any) -> dict[str, Any]:
    return {"jsonrpc": "2.0", "id": request_id if request_id is not None else None, "result": value}


def _failure(request_id: Any, code: int, message: str) -> dict[str, Any]:
    return {"jsonrpc": "2.0", "id": request_id if request_id is not None else None, "error": {"code": code, "message": message}}


def obj(properties: dict[str, Any], required: list[str] | None = None) -> dict[str, Any]:
    schema = {"type": "object", "properties": properties, "additionalProperties": False}
    if required:
        schema["required"] = required
    return schema
