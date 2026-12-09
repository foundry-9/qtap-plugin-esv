# @quilltap/qtap-plugin-esv

A [Quilltap](https://quilltap.io) tool plugin that lets characters in the Salon look up and search the **ESV (English Standard Version)** Bible through Crossway's [ESV API](https://api.esv.org).

## Tools

| Tool | What it does | Effect |
|------|--------------|--------|
| `esv_passage` | Fetches passage text by reference: `John 3:16`, `Psalm 23`, `Rom 8:28-39`, or several separated by semicolons. Optional per-call overrides: `include_verse_numbers`, `include_headings`, `include_footnotes`. | read |
| `esv_search` | Full-text search of the ESV. Quote a phrase for an exact match (`"living water"`). Optional `page` and `page_size` (1–100). | read |

Both tools are declared `read`, so Quilltap offers them on read-only turns as well.

## Setup

1. Create an ESV API application at <https://api.esv.org/account/create-application/> and copy its token.
2. Install the plugin (Settings → Plugins, search for `@quilltap/qtap-plugin-esv`).
3. Click **Settings** on the ESV Bible plugin card and paste the token into **ESV API Key**. You can paste either the bare token or `Token <key>`.

The tools stay hidden from the LLM until a key is set. The key is a `password` field, so Quilltap leaves it out of exports and backups.

### Options

| Setting | Default | |
|---------|---------|---|
| ESV API Key | — | Required |
| Include Section Headings | on | Default for `esv_passage` |
| Include Footnotes | off | Default for `esv_passage` |
| Include Verse Numbers | on | Default for `esv_passage` |
| Search Results Per Page | 20 | Default for `esv_search` (1–100) |
| Request Timeout | 15 s | 1–60 |

## ESV API terms

The ESV API is for **non-commercial use only**. Crossway's [conditions](https://api.esv.org/#conditions) include:

- At most 500 verses, or half a book, per request (whichever is less).
- Rate limits of 60 requests a minute, 1,000 an hour, and 5,000 a day.
- Every quotation has to show "ESV", and each page has to link to esv.org. The plugin includes the `(ESV)` short copyright on passages and adds an esv.org attribution line to every result.
- Don't publish or share your API key.

## Development

```bash
npm install
npm run check      # typecheck + tests + build → dist/index.js
```

The plugin is built against `@quilltap/plugin-sdk` (plugin contract 1), so it needs Quilltap 4.17 or later. The build stamps `manifest.json` and `package.json` with the contract and SDK version; Quilltap won't load the plugin without them.

To check it the way Quilltap will load it, and to try it in a local instance (Quilltap 4.17+ CLI):

```bash
npx quilltap plugins validate .
npx quilltap plugins link . --instance <name>
```

Tests use Node's built-in test runner with a stubbed `fetch`, so they don't call the real API. The plugin has no runtime dependencies: it imports only types from `@quilltap/plugin-sdk`.

## License

MIT. The ESV text is © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved.
