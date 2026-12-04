# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

A Quilltap tool plugin (`TOOL_PROVIDER`) that gives Salon characters two read-only tools backed by Crossway's ESV API (https://api.esv.org): `esv_passage` (passage text by reference) and `esv_search` (full-text search). It implements the `ToolPlugin` interface from `@quilltap/plugin-types` using the multi-tool pattern (`getToolDefinitions` / `executeByName`).

## Commands

```bash
npm run typecheck    # tsc, no emit
npm test             # node --test on test/*.test.ts (Node's native TS stripping; no network)
npm run build        # esbuild bundle to dist/index.js + copy manifest.json into dist/
npm run check        # all three; runs on prepublishOnly
```

## Architecture

- **`src/index.ts`**: `createPlugin(fetchImpl?)` builds the plugin, and the exported `plugin` is the runtime instance. Tests inject a fake fetch.
- **`src/tools.ts`**: tool definitions (hand-written JSON Schema) and their validators. Keep these two in step; the tests check both.
- **`src/esv-client.ts`**: URL builders plus `fetchPassage` / `searchPassages`. Errors come back as `{ ok: false, error }` values, never thrown, and are written for the LLM to relay.
- **`src/format.ts`**: turns API responses into LLM text and adds the esv.org attribution.
- **`src/config.ts`**: reads the stored config defensively (clamps numbers, strips a leading `Token ` from the key).
- **`manifest.json`**: `configSchema` holds the `apiKey` password field. `isConfigured` hides both tools until it is set.

## Key Patterns

- **No runtime dependencies.** Quilltap lends npm-installed plugins only `react`, not `zod`, so validation is hand-written. `@quilltap/plugin-types` provides types only (devDependency, external in esbuild).
- **Imports use `.ts` extensions** (`allowImportingTsExtensions`) so `node --test` can run the sources directly. esbuild handles them for the bundle.
- **`validateInput` doesn't know which tool it's checking**, because Quilltap calls it without a tool name. It accepts input valid for either tool, and `executeByName` re-validates per tool with a specific message.
- **ESV terms:** non-commercial use only, at most 500 verses or half a book per query, and 60/min, 1,000/hr, 5,000/day. Always keep `include-short-copyright=true` and the esv.org attribution line.
- **Git:** `CLAUDE.md` is committed (as in the other plugins). `.vscode/` and `dist/` are ignored.
- **Local testing:** a scoped plugin's folder name uses `--` in place of `/`, so symlink this folder into Quilltap's `plugins/installed/` as `@quilltap--qtap-plugin-esv`.
