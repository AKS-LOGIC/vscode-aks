"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/services/browser-search/mcp-server.ts
var mcp_server_exports = {};
__export(mcp_server_exports, {
  INSTRUCTIONS: () => INSTRUCTIONS,
  PROTOCOL_VERSION: () => PROTOCOL_VERSION,
  SERVER_NAME: () => SERVER_NAME,
  TOOL: () => TOOL,
  TOOL_ID: () => TOOL_ID,
  TOOL_NAME: () => TOOL_NAME,
  handleRequest: () => handleRequest,
  main: () => main
});
module.exports = __toCommonJS(mcp_server_exports);

// src/services/browser-search/engines.ts
var SEARCH_ENGINES = ["google", "bing", "duckduckgo", "brave", "custom"];
var ENGINE_URLS = {
  google: "https://www.google.com/search?q={q}",
  bing: "https://www.bing.com/search?q={q}&mkt=en-US&setlang=en",
  duckduckgo: "https://duckduckgo.com/?q={q}&ia=web",
  brave: "https://search.brave.com/search?q={q}&source=web"
};
function quotePlus(query) {
  return encodeURIComponent(query).replace(/%20/g, "+");
}
function buildSearchUrl(engine, query, custom) {
  const encoded = quotePlus(query);
  if (engine === "custom") {
    if (!custom || !custom.includes("%s")) {
      throw new Error("A custom search URL template containing %s is required for the custom search engine");
    }
    return custom.replace("%s", encoded);
  }
  return ENGINE_URLS[engine].replace("{q}", encoded);
}

// src/services/browser-automation/detect.ts
var import_node_fs = require("node:fs");
var os = __toESM(require("node:os"));
var path = __toESM(require("node:path"));

// src/util/process.ts
var import_child_process = require("child_process");
var import_util = require("util");
var _exec = (0, import_util.promisify)(import_child_process.execFile);
function spawn(cmd, args, opts = {}) {
  return (0, import_child_process.spawn)(cmd, args, { windowsHide: true, ...opts });
}
async function exec(cmd, args, opts = {}) {
  return _exec(cmd, args, { ...opts, encoding: "utf8", windowsHide: true });
}

// src/services/browser-automation/detect.ts
var LINUX_CANDIDATES = [
  "/usr/bin/vivaldi",
  "/usr/bin/vivaldi-stable",
  "/usr/bin/vivaldi-snapshot",
  "/opt/vivaldi/vivaldi",
  "/opt/vivaldi/vivaldi-bin"
];
var MAC_CANDIDATES = [
  "/Applications/Vivaldi.app/Contents/MacOS/Vivaldi",
  "/Applications/Vivaldi Snapshot.app/Contents/MacOS/Vivaldi"
];
var FLATPAK_APP = "com.vivaldi.Vivaldi";
function flatpakRoot(home) {
  return path.join(home, ".var", "app", FLATPAK_APP);
}
function linuxProfileDir(deps) {
  const config = deps.env.XDG_CONFIG_HOME || path.join(deps.home, ".config");
  const native = path.join(config, "vivaldi");
  if (deps.exists(native)) return native;
  const flatpak = path.join(flatpakRoot(deps.home), "config", "vivaldi");
  if (deps.exists(flatpak)) return flatpak;
  return void 0;
}
function macProfileDir(deps) {
  return path.join(deps.home, "Library", "Application Support", "Vivaldi");
}
function windowsProfileDir(deps) {
  const local = deps.env.LOCALAPPDATA;
  return local ? path.join(local, "Vivaldi", "User Data") : void 0;
}
function first(candidates, deps) {
  return candidates.find((file) => deps.exists(file));
}
function flatpakExecutable(deps) {
  if (deps.platform !== "linux") return void 0;
  const installed = deps.exists(path.join(flatpakRoot(deps.home), "current", "active")) || deps.exists("/var/lib/flatpak/app/" + FLATPAK_APP) || deps.exists(path.join(deps.home, ".local", "share", "flatpak", "app", FLATPAK_APP));
  if (!installed) return void 0;
  return deps.which("flatpak") ?? (deps.exists("/usr/bin/flatpak") ? "/usr/bin/flatpak" : void 0);
}
function detectVivaldi(deps) {
  if (deps.platform === "linux") {
    const native = first(LINUX_CANDIDATES, deps) ?? deps.which("vivaldi") ?? deps.which("vivaldi-stable");
    if (native) return { executable: native, profileDir: linuxProfileDir(deps), source: "linux" };
    const flatpak = flatpakExecutable(deps);
    if (flatpak) {
      return {
        executable: flatpak,
        args: ["run", FLATPAK_APP],
        profileDir: path.join(flatpakRoot(deps.home), "config", "vivaldi"),
        source: "flatpak"
      };
    }
    return null;
  }
  if (deps.platform === "darwin") {
    const executable = first(MAC_CANDIDATES, deps) ?? deps.which("vivaldi");
    return executable ? { executable, profileDir: macProfileDir(deps), source: "macos" } : null;
  }
  if (deps.platform === "win32") {
    const programFiles = deps.env["PROGRAMFILES"];
    const programFilesX86 = deps.env["PROGRAMFILES(X86)"];
    const candidates = [
      deps.env.LOCALAPPDATA ? path.join(deps.env.LOCALAPPDATA, "Vivaldi", "Application", "vivaldi.exe") : void 0,
      programFiles ? path.join(programFiles, "Vivaldi", "Application", "vivaldi.exe") : void 0,
      programFilesX86 ? path.join(programFilesX86, "Vivaldi", "Application", "vivaldi.exe") : void 0
    ].filter((file) => Boolean(file));
    const executable = first(candidates, deps) ?? deps.which("vivaldi.exe") ?? deps.which("vivaldi");
    return executable ? { executable, profileDir: windowsProfileDir(deps), source: "windows" } : null;
  }
  return null;
}
var DEBUG_FLAG = /--remote-debugging-port=(\d{1,5})/;
function isBrowserLine(line) {
  return /vivaldi|chromium|chrome|brave|msedge/i.test(line) && !/crashpad_handler/i.test(line);
}
function findPortlessDailyBrowser(lines) {
  for (const line of lines) {
    if (!isBrowserLine(line)) continue;
    if (DEBUG_FLAG.test(line)) continue;
    if (/--user-data-dir=/.test(line)) continue;
    if (/vivaldi/i.test(line)) return line;
  }
  return null;
}
function findDebugPort(lines) {
  for (const line of lines) {
    if (!isBrowserLine(line)) continue;
    const match = DEBUG_FLAG.exec(line);
    if (!match) continue;
    const port = Number(match[1]);
    if (Number.isInteger(port) && port > 0 && port <= 65535) return port;
  }
  return null;
}
var DEFAULT_DEBUG_PORT = 9222;
async function probe(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}
function which(name) {
  const dirs = (process.env.PATH ?? "").split(path.delimiter);
  const extensions = process.platform === "win32" ? [".exe", ".cmd", ".bat", ""] : [""];
  for (const dir of dirs) {
    for (const extension of extensions) {
      const candidate = path.join(dir, name + extension);
      if ((0, import_node_fs.existsSync)(candidate)) return candidate;
    }
  }
  return void 0;
}
async function processList() {
  if (process.platform === "win32") {
    const { stdout: stdout2 } = await exec("wmic", ["process", "get", "commandline"]).catch(() => ({ stdout: "" }));
    return stdout2.split(/\r?\n/);
  }
  const { stdout } = await exec("ps", ["-eo", "pid=,args="]).catch(() => ({ stdout: "" }));
  return stdout.split("\n");
}
function realDeps() {
  return {
    platform: process.platform,
    env: process.env,
    home: os.homedir(),
    exists: import_node_fs.existsSync,
    which,
    processList,
    probe
  };
}

// src/services/browser-automation/launch.ts
function launch(location, port) {
  const args = [...location.args ?? [], `--remote-debugging-port=${port}`, "--remote-debugging-address=127.0.0.1"];
  const child = spawn(location.executable, args, { detached: true, stdio: "ignore" });
  child.unref();
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function waitForCdp(probe2, port, attempts = 30, intervalMs = 500) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (await probe2(port)) return;
    await sleep(intervalMs);
  }
  throw new Error(`Vivaldi did not expose a remote debugging endpoint on port ${port}`);
}

// src/services/browser-search/cdp.ts
var CDP_TIMEOUT_MS = 3e4;
var CDP_CONNECT_TIMEOUT_MS = 1e4;
function defaultSocket(url) {
  const Socket = globalThis.WebSocket;
  if (typeof Socket === "undefined") {
    throw new Error("global WebSocket is unavailable; browser search needs a Node runtime with WebSocket support");
  }
  return new Socket(url);
}
async function defaultVersion(port, timeoutMs) {
  const response = await fetch(`http://127.0.0.1:${port}/json/version`, {
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!response.ok) throw new Error(`browser debugging endpoint on port ${port} returned ${response.status}`);
  return await response.json();
}
function parseMessage(data) {
  if (typeof data !== "string") return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}
function tab(send, targetId, sessionId) {
  return {
    async url() {
      const info = await send("Target.getTargetInfo", { targetId });
      return info.targetInfo?.url ?? "";
    },
    async navigate(url) {
      await send("Page.navigate", { url }, sessionId);
    },
    async evaluate(fn, arg) {
      const expression = `(${fn.toString()})(${JSON.stringify(arg)})`;
      const evaluated = await send("Runtime.evaluate", { expression, returnByValue: true }, sessionId);
      if (evaluated.exceptionDetails) {
        const detail = evaluated.exceptionDetails.exception?.description ?? evaluated.exceptionDetails.text ?? "evaluation failed";
        throw new Error(`Runtime.evaluate: ${detail}`);
      }
      return evaluated.result?.value;
    },
    async close() {
      await send("Target.closeTarget", { targetId });
    }
  };
}
async function connect(port, options = {}) {
  const timeoutMs = options.timeoutMs ?? CDP_TIMEOUT_MS;
  const connectTimeoutMs = Math.min(timeoutMs, CDP_CONNECT_TIMEOUT_MS);
  const make = options.socket ?? defaultSocket;
  const fetchVersion = options.fetchVersion ?? defaultVersion;
  const version = await fetchVersion(port, connectTimeoutMs);
  const endpoint = version.webSocketDebuggerUrl;
  if (!endpoint) throw new Error(`browser on port ${port} did not advertise a webSocketDebuggerUrl`);
  const ws = make(endpoint);
  const pending = /* @__PURE__ */ new Map();
  let nextId = 0;
  const rejectAll = (error) => {
    for (const [id, entry] of pending) {
      clearTimeout(entry.timer);
      pending.delete(id);
      entry.reject(error);
    }
  };
  ws.onmessage = (event) => {
    const message = parseMessage(event.data);
    if (!message || typeof message.id !== "number") return;
    const entry = pending.get(message.id);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.delete(message.id);
    if (message.error) entry.reject(new Error(`${entry.method}: ${message.error.message ?? "CDP error"}`));
    else entry.resolve(message.result);
  };
  const handshake = Promise.withResolvers();
  const handshakeTimer = setTimeout(
    () => handshake.reject(new Error(`CDP connect timed out after ${connectTimeoutMs}ms`)),
    connectTimeoutMs
  );
  let ready = false;
  ws.onopen = () => {
    ready = true;
    clearTimeout(handshakeTimer);
    handshake.resolve();
  };
  ws.onerror = () => {
    if (ready) {
      rejectAll(new Error("CDP socket error"));
      return;
    }
    clearTimeout(handshakeTimer);
    handshake.reject(new Error("CDP socket error"));
  };
  await handshake.promise;
  const send = (method, params = {}, sessionId, requestTimeout = timeoutMs) => {
    const id = ++nextId;
    const deferred = Promise.withResolvers();
    const entry = {
      method,
      resolve: deferred.resolve,
      reject: deferred.reject,
      timer: setTimeout(() => {
        pending.delete(id);
        deferred.reject(new Error(`${method}: timeout`));
      }, requestTimeout)
    };
    pending.set(id, entry);
    try {
      ws.send(JSON.stringify({ id, method, params, ...sessionId ? { sessionId } : {} }));
    } catch (error) {
      clearTimeout(entry.timer);
      pending.delete(id);
      deferred.reject(error instanceof Error ? error : new Error(String(error)));
    }
    return deferred.promise;
  };
  const openTab = async (initial = "about:blank") => {
    const created = await send("Target.createTarget", { url: initial });
    if (!created.targetId) throw new Error("Target.createTarget did not return a targetId");
    const attached = await send("Target.attachToTarget", { targetId: created.targetId, flatten: true });
    if (!attached.sessionId) throw new Error("Target.attachToTarget did not return a sessionId");
    return tab(send, created.targetId, attached.sessionId);
  };
  const close = () => {
    rejectAll(new Error("CDP connection closed"));
    ws.close();
  };
  return { send, openTab, close };
}

// src/services/browser-search/extract.ts
function extractSerp(input) {
  const cap = Math.max(input.count, 8);
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  const read = (element) => {
    const text = element ? element.innerText || element.textContent : "";
    return (text || "").replace(/\s+/g, " ").trim();
  };
  const add = (title, url, snippet) => {
    const href = (url || "").trim();
    if (!href.startsWith("http") || seen.has(href)) return;
    seen.add(href);
    out.push({ title: (title || "").trim(), url: href, snippet: (snippet || "").trim() });
  };
  const decodeBing = (href) => {
    const value = (href || "").replace(/&amp;/g, "&");
    if (value.indexOf("/ck/a") === -1) return value;
    try {
      const query = value.split("?")[1] || "";
      const entry = query.split("&").find((part) => part.split("=")[0] === "u");
      const raw = entry ? decodeURIComponent(entry.split("=").slice(1).join("=")) : "";
      if (raw.indexOf("a1") !== 0) return value;
      const base64 = raw.slice(2).replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
      const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    } catch {
      return value;
    }
  };
  const google = () => {
    for (const anchor of document.querySelectorAll("#search a[href], #rso a[href]")) {
      const heading = anchor.querySelector("h3");
      const href = anchor.href || "";
      if (!heading || !href.startsWith("http") || /google\.|\/search\?/.test(href)) continue;
      add(read(heading), href, "");
      if (out.length >= cap) break;
    }
  };
  const bing = () => {
    for (const item of document.querySelectorAll("#b_results > li.b_algo")) {
      const anchor = item.querySelector("h2 a");
      if (!anchor) continue;
      const paragraph = item.querySelector(".b_caption p") || item.querySelector("p");
      add(read(anchor), decodeBing(anchor.href), read(paragraph).slice(0, 300));
      if (out.length >= cap) break;
    }
  };
  const duckduckgo = () => {
    for (const item of document.querySelectorAll('article[data-testid="result"]')) {
      const anchor = item.querySelector('a[data-testid="result-title-a"]');
      if (!anchor) continue;
      const snippet = item.querySelector('[data-result="snippet"]');
      add(read(anchor), anchor.href, read(snippet).slice(0, 300));
      if (out.length >= cap) break;
    }
  };
  const brave = () => {
    for (const item of document.querySelectorAll('.snippet[data-type="web"]')) {
      const anchor = item.querySelector('a[href^="http"]');
      if (!anchor) continue;
      const name = read(item.querySelector(".title")) || read(anchor);
      const description = item.querySelector(".snippet-description");
      const snippet = description ? read(description) : read(item).replace(name, "").trim();
      add(name, anchor.href, snippet.slice(0, 300));
      if (out.length >= cap) break;
    }
  };
  const extract = input.engine === "bing" ? bing : input.engine === "duckduckgo" ? duckduckgo : input.engine === "brave" ? brave : google;
  extract();
  return out.slice(0, input.count);
}
var STOPWORDS = /* @__PURE__ */ new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "of",
  "to",
  "in",
  "for",
  "on",
  "is",
  "are",
  "best",
  "top",
  "how",
  "what",
  "why",
  "vs",
  "with",
  "review",
  "reviews",
  "guide",
  "worth",
  "it",
  "your",
  "you"
]);
function looksDecoy(query, results) {
  if (!results.length) return false;
  const words = (query.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter((word) => !STOPWORDS.has(word));
  if (words.length < 2) return false;
  const hits = results.filter((result2) => {
    const blob = `${result2.title} ${result2.snippet} ${result2.url}`.toLowerCase();
    return words.some((word) => blob.includes(word));
  }).length;
  return hits < Math.max(1, results.length * 0.34);
}

// src/services/browser-search/ladder.ts
var PORTLESS_ERROR = "Unable to launch with user profile as non debug port instance is running with user profile. Close Vivaldi and relaunch it with --remote-debugging-port=9222.";
var MISSING_ERROR = "Vivaldi was not found. Install Vivaldi, or switch Browser Automation to Built-in mode.";
async function planConnection(deps) {
  if (deps.isAttached()) return { kind: "attached" };
  const port = await deps.probeDebugPort();
  if (port) return { kind: "attach", port };
  const portless = await deps.findPortless();
  if (portless) return { kind: "error", message: PORTLESS_ERROR };
  const location = deps.detect();
  if (!location) return { kind: "error", message: MISSING_ERROR };
  return { kind: "launch", location, port: DEFAULT_DEBUG_PORT };
}

// src/services/browser-search/scratch.ts
var SCRATCH_MAX = 6;
var OPEN_TIMEOUT_MS = 2e4;
var CLOSE_TIMEOUT_MS = 8e3;
var active = 0;
function createLock() {
  let chain = Promise.resolve();
  return {
    run(task) {
      const next = chain.then(task, task);
      chain = next.then(
        () => void 0,
        () => void 0
      );
      return next;
    }
  };
}
function withTimeout(promise, ms, message) {
  const deferred = Promise.withResolvers();
  const timer = setTimeout(() => deferred.reject(new Error(message)), ms);
  promise.then(
    (value) => {
      clearTimeout(timer);
      deferred.resolve(value);
    },
    (error) => {
      clearTimeout(timer);
      deferred.reject(error);
    }
  );
  return deferred.promise;
}
function sleep2(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function closePage(page, timeoutMs) {
  try {
    await withTimeout(page.close(), timeoutMs, "scratch tab close timed out");
  } catch {
  }
}
async function openScratch(context, lock2, url = "about:blank") {
  return lock2.run(async () => {
    if (active >= SCRATCH_MAX) {
      throw new Error("scratch tab budget exhausted \u2014 concurrent searches exceeded the tab cap");
    }
    const page = await withTimeout(context.newPage(), OPEN_TIMEOUT_MS, "scratch tab open timed out");
    active += 1;
    if (url !== "about:blank" && "goto" in page && typeof page.goto === "function") {
      try {
        await page.goto(url);
      } catch (error) {
        active = Math.max(0, active - 1);
        await closePage(page, CLOSE_TIMEOUT_MS);
        throw error;
      }
    }
    return page;
  });
}
async function closeScratch(page, timeoutMs = CLOSE_TIMEOUT_MS) {
  if (!page) return;
  try {
    await closePage(page, timeoutMs);
  } finally {
    active = Math.max(0, active - 1);
  }
}

// src/services/browser-search/search.ts
var DEFAULT_COUNT = 8;
var MAX_COUNT = 25;
var POLL_ATTEMPTS = 18;
var POLL_INTERVAL_MS = 500;
var DEGRADED_NOTE = "no results \u2014 the SERP rendered nothing usable (soft-block or no-answer page). Wait and retry, try engine='brave' or 'bing', or narrow the query.";
var connection;
var lock = createLock();
function acceptConsent() {
  const pattern = /before you continue|accept all|i agree|agree to all|accept the use of cookies/i;
  const candidates = Array.from(document.querySelectorAll("button, input[type=submit], a"));
  const target = candidates.find(
    (element) => pattern.test(element.innerText || element.textContent || "")
  );
  if (!target) return false;
  target.click();
  return true;
}
async function ensureConnection() {
  if (connection) return connection;
  const deps = realDeps();
  const lines = await deps.processList();
  const plan = await planConnection({
    isAttached: () => connection !== void 0,
    probeDebugPort: async () => {
      const port2 = findDebugPort(lines);
      if (!port2) return null;
      return await deps.probe(port2) ? port2 : null;
    },
    findPortless: async () => findPortlessDailyBrowser(lines),
    detect: () => detectVivaldi(deps)
  });
  if (plan.kind === "error") throw new Error(plan.message);
  if (plan.kind === "launch") {
    launch(plan.location, plan.port);
    await waitForCdp(deps.probe, plan.port);
  }
  const port = plan.kind === "attach" ? plan.port : plan.kind === "launch" ? plan.port : DEFAULT_DEBUG_PORT;
  connection = await connect(port);
  return connection;
}
async function pollResults(page, engine, count) {
  for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt++) {
    await sleep2(POLL_INTERVAL_MS);
    const data = await page.evaluate(extractSerp, { engine, count }).catch(() => void 0);
    if (Array.isArray(data) && data.length > 0) return data;
  }
  return [];
}
async function search(input) {
  const query = (input.query ?? "").trim();
  if (!query) throw new Error("empty query");
  const count = Math.max(1, Math.min(Math.trunc(input.count ?? DEFAULT_COUNT), MAX_COUNT));
  const url = buildSearchUrl(input.engine, query, input.customUrl);
  const target = await ensureConnection();
  let opened;
  try {
    opened = await openScratch({ newPage: () => target.openTab() }, lock);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      query,
      engine: input.engine,
      count: 0,
      results: [],
      degraded: true,
      note: `could not open a scratch tab: ${detail}`
    };
  }
  const page = opened;
  try {
    let failure2;
    try {
      await page.navigate(url);
      await page.evaluate(acceptConsent).catch(() => void 0);
    } catch (error) {
      failure2 = error instanceof Error ? error.message : String(error);
    }
    const results = failure2 ? [] : await pollResults(page, input.engine, count);
    const decoy = results.length > 0 && looksDecoy(query, results);
    if (decoy) {
      return { query, engine: input.engine, count: 0, results: [], degraded: true, note: DEGRADED_NOTE };
    }
    if (!results.length) {
      return {
        query,
        engine: input.engine,
        count: 0,
        results: [],
        degraded: true,
        note: failure2 ? `${DEGRADED_NOTE} (${failure2})` : DEGRADED_NOTE
      };
    }
    return { query, engine: input.engine, count: results.length, results };
  } finally {
    await closeScratch(page);
  }
}

// src/services/browser-search/mcp-server.ts
var SERVER_NAME = "aks-copilot-search";
var TOOL_NAME = "websearch";
var TOOL_ID = `${SERVER_NAME}_${TOOL_NAME}`;
var PROTOCOL_VERSION = "2024-11-05";
var INSTRUCTIONS = "Web search is provided by this server's websearch tool (aks-copilot-search_websearch); the built-in websearch tool is disabled. Call it whenever the user asks to search the web or when up-to-date information is needed. Never use webfetch to open a search-engine results page (google.com/search, bing.com/search, duckduckgo.com/?q=, search.brave.com); those are blocked. Use websearch for every web lookup. Each search opens a scratch tab in the user's own browser and closes it afterwards, so their tabs are never touched. Pass one focused query; numResults defaults to 8 and is capped at 25. Results come back as JSON with title, url, and snippet. If the response has degraded:true or an empty result list, the search page was blocked or empty: wait briefly and retry, or try a different engine.";
var TOOL = {
  name: TOOL_NAME,
  description: "Search the web through the user's own Vivaldi browser and return live results as JSON. Runs headful, opens a scratch tab, and closes it afterwards.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "The search query." },
      numResults: { type: "number", description: "Maximum results to return (1-25, default 8)." }
    },
    required: ["query"],
    additionalProperties: false
  }
};
function engineFromEnv(env) {
  const value = env.KILO_SEARCH_ENGINE ?? "google";
  return SEARCH_ENGINES.includes(value) ? value : "google";
}
function result(id, value) {
  return { jsonrpc: "2.0", id: id ?? null, result: value };
}
function failure(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}
async function handleRequest(message, runner, env = process.env) {
  const method = message.method;
  if (method === "initialize") {
    return result(message.id, {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: { tools: {} },
      serverInfo: { name: SERVER_NAME, version: "1.0.0" },
      instructions: INSTRUCTIONS
    });
  }
  if (method === "notifications/initialized" || method?.startsWith("notifications/")) return void 0;
  if (method === "ping") return result(message.id, {});
  if (method === "tools/list") return result(message.id, { tools: [TOOL] });
  if (method !== "tools/call") return failure(message.id, -32601, `Method not found: ${method}`);
  const params = message.params ?? {};
  if (params.name !== TOOL_NAME) return failure(message.id, -32602, `Unknown tool: ${String(params.name)}`);
  const args = params.arguments ?? {};
  if (typeof args.query !== "string" || !args.query.trim()) {
    return result(message.id, {
      content: [{ type: "text", text: "websearch requires a non-empty query" }],
      isError: true
    });
  }
  const count = typeof args.numResults === "number" ? args.numResults : void 0;
  try {
    const response = await runner.run({
      query: args.query,
      engine: engineFromEnv(env),
      count,
      customUrl: env.KILO_SEARCH_CUSTOM_URL
    });
    return result(message.id, { content: [{ type: "text", text: JSON.stringify(response) }] });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return result(message.id, { content: [{ type: "text", text: detail }], isError: true });
  }
}
function write(message) {
  process.stdout.write(`${JSON.stringify(message)}
`);
}
function main() {
  const runner = { run: (input) => search(input) };
  const pending = /* @__PURE__ */ new Set();
  let buffer = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    buffer += chunk;
    let index = buffer.indexOf("\n");
    while (index !== -1) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      index = buffer.indexOf("\n");
      if (!line) continue;
      let parsed;
      try {
        parsed = JSON.parse(line);
      } catch {
        continue;
      }
      const job = handleRequest(parsed, runner).then((response) => {
        if (response !== void 0) write(response);
      }).catch((error) => console.error("[aks-copilot-search] request failed:", error));
      pending.add(job);
      void job.then(() => pending.delete(job));
    }
  });
  process.stdin.on("end", () => {
    void Promise.allSettled([...pending]).then(() => process.exit(0));
  });
}
var isEntryPoint = typeof require !== "undefined" && typeof module !== "undefined" && require.main === module;
if (isEntryPoint) main();
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  INSTRUCTIONS,
  PROTOCOL_VERSION,
  SERVER_NAME,
  TOOL,
  TOOL_ID,
  TOOL_NAME,
  handleRequest,
  main
});
//# sourceMappingURL=browser-search-mcp.js.map
