const fs = require("node:fs")
const path = require("node:path")
const { createRequire } = require("node:module")

function copy(name, from, dir) {
  const file = createRequire(path.join(from, "package.json"))
    .resolve.paths(name)
    ?.map((dir) => path.join(dir, name, "package.json"))
    .find((file) => fs.existsSync(file))
  if (!file) throw new Error(`Could not locate runtime package ${name}`)

  const root = fs.realpathSync(path.dirname(file))
  const pkg = require(file)
  const target = path.join(dir, name)
  fs.rmSync(target, { recursive: true, force: true })
  fs.cpSync(root, target, {
    recursive: true,
    dereference: true,
    filter: (file) => path.basename(file) !== "node_modules",
  })
  for (const dep of Object.keys(pkg.dependencies ?? {})) copy(dep, root, path.join(target, "node_modules"))
}

/**
 * Bundle-time copy of the Patchright runtime into dist/node_modules.
 *
 * `patchright-core` is the direct replacement for the bundled `playwright-core`
 * runtime. It is self-contained (no package dependencies), so the copy list is
 * a single package. Its modules are left external so the shipped
 * dist/node_modules/patchright-core copy is what resolves at runtime.
 *
 * `@playwright/mcp` is intentionally NOT bundled here: the built-in MCP server
 * is spawned through `npx` and never ships in dist. A build check rejects any
 * `playwright`/`playwright-core` package in dist/ so the substitution cannot
 * silently regress.
 */
module.exports = {
  name: "patchright-runtime",
  setup(build) {
    build.onResolve({ filter: /^patchright-core(?:\/|$)/ }, (args) => ({ path: args.path, external: true }))
    build.onEnd((result) => {
      if (result.errors.length) return
      const file = path.resolve(build.initialOptions.absWorkingDir ?? process.cwd(), build.initialOptions.outfile)
      const dir = path.join(path.dirname(file), "node_modules")
      for (const name of ["patchright-core"]) copy(name, path.join(__dirname, ".."), dir)
    })
  },
}
