# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

A Quilltap tool plugin (`TOOL_PROVIDER`) that gives Salon characters two read-only tools backed by Crossway's ESV API (https://api.esv.org): `esv_passage` (passage text by reference) and `esv_search` (full-text search). It implements the `ToolPlugin` interface from `@quilltap/plugin-sdk` (plugin contract 1) using the multi-tool pattern (`getToolDefinitions` / `executeByName`).

## Commands

```bash
npm run typecheck    # tsc, no emit
npm test             # node --test on test/*.test.ts (Node's native TS stripping; no network)
npm run build        # esbuild bundle to dist/index.js, stamp manifest.json + package.json, copy manifest.json into dist/
npm run check        # all three; runs on prepublishOnly
```

## Architecture

- **`src/index.ts`**: `createPlugin(fetchImpl?)` builds the plugin, and the exported `plugin` is the runtime instance. Tests inject a fake fetch.
- **`src/tools.ts`**: tool definitions (hand-written JSON Schema) and their validators. Keep these two in step; the tests check both.
- **`src/esv-client.ts`**: URL builders plus `fetchPassage` / `searchPassages`. Errors come back as `{ ok: false, error }` values, never thrown, and are written for the LLM to relay.
- **`src/format.ts`**: turns API responses into LLM text and adds the esv.org attribution.
- **`src/config.ts`**: reads the stored config defensively (clamps numbers, strips a leading `Token ` from the key).
- **`esbuild.config.mjs`**: bundles, then writes the contract stamp (`contract`, `sdkVersion`) into `manifest.json` and `package.json` with the SDK's `stampManifest` / `stampPackageJson`. Quilltap refuses an unstamped plugin, so build before publishing and commit the stamps.
- **`manifest.json`**: `configSchema` holds the `apiKey` password field. `isConfigured` hides both tools until it is set.

## Key Patterns

- **No runtime dependencies.** Only types are imported from `@quilltap/plugin-sdk` (devDependency; `zod` is there as its required peer). Quilltap lends the SDK and `zod` at load, so `HOST_PROVIDED_MODULES` are external in esbuild. Validation is hand-written; `zod` could be used now that it is lent, but nothing needs it.
- **`manifest.json` must pass `PluginManifestSchema`**, which rejects unknown keys (`compatibility`, `typescript`, `frontend`, `styling` are gone). A test checks it with `loadManifest` from `@quilltap/plugin-sdk/testing`.
- **Imports use `.ts` extensions** (`allowImportingTsExtensions`) so `node --test` can run the sources directly. esbuild handles them for the bundle.
- **`validateInput(input, toolName)` checks against the named tool** and rejects unknown names. `executeByName` re-validates and explains what is wrong, for callers that skip `validateInput`.
- **ESV terms:** non-commercial use only, at most 500 verses or half a book per query, and 60/min, 1,000/hr, 5,000/day. Always keep `include-short-copyright=true` and the esv.org attribution line.
- **Git:** `CLAUDE.md` is committed (as in the other plugins). `.vscode/` and `dist/` are ignored.
- **Local testing:** `npx quilltap plugins validate .` checks the plugin the way Quilltap loads it, and `npx quilltap plugins link . --instance <name>` loads it from this folder (needs the Quilltap 4.17+ CLI).
