/**
 * esbuild plugin that rewrites `playwright-core`/`playwright` imports to
 * `patchright-core`, keeping them external so the shipped dist/node_modules copy
 * resolves at runtime.
 *
 * The official `@playwright/mcp` package is unmodified; this alias makes it run
 * on the Patchright runtime. Used by the `dist/browser-mcp.js` bundle.
 */
module.exports = {
  name: "playwright-to-patchright",
  setup(build) {
    build.onResolve({ filter: /^playwright-core(\/|$)/ }, (args) => ({
      path: "patchright-core" + args.path.slice("playwright-core".length),
      external: true,
    }))
    build.onResolve({ filter: /^playwright(\/|$)/ }, (args) => ({
      path: "patchright-core" + args.path.slice("playwright".length),
      external: true,
    }))
  },
}
