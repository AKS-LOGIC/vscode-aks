#!/usr/bin/env node
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

// ../../reference-extensions/kilocode/node_modules/.bun/@playwright+mcp@0.0.82/node_modules/@playwright/mcp/package.json
var require_package = __commonJS({
  "../../reference-extensions/kilocode/node_modules/.bun/@playwright+mcp@0.0.82/node_modules/@playwright/mcp/package.json"(exports2, module2) {
    module2.exports = {
      name: "@playwright/mcp",
      version: "0.0.82",
      description: "Playwright Tools for MCP",
      repository: {
        type: "git",
        url: "git+https://github.com/microsoft/playwright-mcp.git"
      },
      homepage: "https://playwright.dev",
      engines: {
        node: ">=18"
      },
      author: {
        name: "Microsoft Corporation"
      },
      license: "Apache-2.0",
      mcpName: "io.github.microsoft/playwright-mcp",
      scripts: {
        lint: "node update-readme.js",
        test: "playwright test",
        ctest: "playwright test --project=chrome",
        ftest: "playwright test --project=firefox",
        wtest: "playwright test --project=webkit",
        dtest: "MCP_IN_DOCKER=1 playwright test --project=chromium-docker",
        build: "echo OK",
        "npm-publish": "npm run lint && npm run test && npm publish",
        "docker-build": "docker build --no-cache -t playwright-mcp-dev:latest .",
        "docker-rm": "docker rm playwright-mcp-dev",
        "docker-run": "docker run -it -p 8080:8080 --name playwright-mcp-dev playwright-mcp-dev:latest",
        roll: "node roll.js"
      },
      exports: {
        "./package.json": "./package.json",
        ".": {
          types: "./index.d.ts",
          default: "./index.js"
        }
      },
      dependencies: {
        playwright: "1.64.0-alpha-1789764292000",
        "playwright-core": "1.64.0-alpha-1789764292000"
      },
      devDependencies: {
        "@modelcontextprotocol/sdk": "^1.25.2",
        "@playwright/test": "1.64.0-alpha-1789764292000",
        "@types/node": "^24.3.0"
      },
      bin: {
        "playwright-mcp": "cli.js"
      }
    };
  }
});

// ../../reference-extensions/kilocode/node_modules/.bun/@playwright+mcp@0.0.82/node_modules/@playwright/mcp/cli.js
var { program } = require("patchright-core/lib/utilsBundle");
var { tools, libCli } = require("patchright-core/lib/coreBundle");
if (process.argv.includes("install-browser")) {
  const argv = process.argv.map((arg) => arg === "install-browser" ? "install" : arg);
  libCli.decorateProgram(program);
  void program.parseAsync(argv);
  return;
}
var packageJSON = require_package();
var p = program.version("Version " + packageJSON.version).name("Playwright MCP");
tools.decorateMCPCommand(p, packageJSON.version);
void program.parseAsync(process.argv);
//# sourceMappingURL=browser-mcp.js.map
