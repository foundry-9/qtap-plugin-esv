# Changelog for @quilltap/qtap-plugin-esv

## 2.0.0

- Built against `@quilltap/plugin-sdk` (plugin contract 1) in place of `@quilltap/plugin-types`; requires Quilltap 4.17 or later
- The build stamps `manifest.json` and `package.json` with the contract and SDK version
- `validateInput` checks arguments against the tool being called, not against either tool
- Removed manifest keys the contract-1 schema no longer accepts (`compatibility`, `typescript`, `frontend`, `styling`)

## 1.0.0

- Initial release of the ESV Bible tool plugin for Quilltap
- `esv_passage` tool: fetch ESV passage text by reference, with per-call control of verse numbers, headings and footnotes
- `esv_search` tool: full-text ESV search with paging (1–100 results per page)
- Both tools are declared `read`, so they are offered on read-only turns
- Requires an ESV API key (password field, kept out of exports and backups); tools are hidden from the LLM until it is set
- Crossway attribution: "(ESV)" short copyright on passages and an esv.org link on every result
- Readable error messages for bad keys, rate limiting, timeouts, network failures and unmatched references
