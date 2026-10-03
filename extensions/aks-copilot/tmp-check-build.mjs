import { build } from "esbuild"
const entry = process.argv[2]
try {
  await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    outfile: "/tmp/_loc_check_out.js",
    platform: "browser",
    format: "esm",
    logLevel: "silent",
    loader: { ".css": "empty", ".woff": "empty", ".woff2": "empty", ".ttf": "empty", ".png": "empty", ".svg": "empty" },
    external: ["@aks-copilot/*", "@thisbeyond/*", "@xterm/*", "@vscode/*", "@pierre/*", "solid-js", "solid-js/*", "diff", "marked", "fuzzysort", "fastest-levenshtein", "*?worker", "*?url"],
  })
  console.log("BUILD_OK", entry)
} catch (e) {
  console.log("BUILD_FAIL", entry)
  const msgs = e.errors ?? []
  for (const m of msgs.slice(0, 30)) {
    console.log(`${m.location?.file}:${m.location?.line}:${m.location?.column} ${m.text}`)
  }
  process.exit(1)
}
