import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkExportShape, loadManifest } from '@quilltap/plugin-sdk/testing';
import * as pluginModule from '../src/index.ts';
import { createPlugin } from '../src/index.ts';
import { readConfig } from '../src/config.ts';
import { buildPassageUrl, buildSearchUrl, type FetchLike } from '../src/esv-client.ts';
import { isPassageInput, isSearchInput, toolDefinitions } from '../src/tools.ts';

const KEY = 'abc123';

function context(toolConfig: Record<string, unknown> = { apiKey: KEY }) {
  return { userId: 'u', chatId: 'c', toolConfig };
}

/** A fake fetch that records the last request and answers with `status`/`body`. */
function fakeFetch(status: number, body: unknown) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const impl: FetchLike = async (url, init) => {
    calls.push({ url, init });
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    return new Response(text, { status, headers: { 'Content-Type': 'application/json' } });
  };
  return { impl, calls };
}

const PASSAGE_BODY = {
  query: 'John 11:35',
  canonical: 'John 11:35',
  parsed: [[43011035, 43011035]],
  passage_meta: [{ canonical: 'John 11:35' }],
  passages: ['John 11:35\n\n  [35] Jesus wept. (ESV)'],
};

const SEARCH_BODY = {
  page: 1,
  total_results: 42,
  total_pages: 3,
  results: [
    { reference: 'John 4:10', content: 'Jesus answered her, "If you knew the gift of God..."' },
    { reference: 'John 7:38', content: 'Whoever believes in me,\n as the Scripture has said...' },
  ],
};

// ---------------------------------------------------------------- config

test('isConfigured requires a non-blank API key', () => {
  const p = createPlugin();
  assert.equal(p.isConfigured!({}), false);
  assert.equal(p.isConfigured!({ apiKey: '   ' }), false);
  assert.equal(p.isConfigured!({ apiKey: 'Token ' }), false);
  assert.equal(p.isConfigured!({ apiKey: KEY }), true);
});

test('readConfig clamps numbers, accepts numeric strings, strips "Token "', () => {
  const c = readConfig({ apiKey: ' Token xyz ', searchPageSize: '500', timeoutSeconds: 0 });
  assert.equal(c.apiKey, 'xyz');
  assert.equal(c.searchPageSize, 100);
  assert.equal(c.timeoutSeconds, 1);
  assert.equal(c.includeFootnotes, false);
});

// ---------------------------------------------------------------- tool definitions

test('provides esv_passage and esv_search, both read-only', async () => {
  const p = createPlugin();
  const defs = await p.getToolDefinitions({});
  assert.deepEqual(defs.map((d) => d.function.name), ['esv_passage', 'esv_search']);
  const effects = await p.getToolEffects!({});
  assert.deepEqual(effects, { esv_passage: 'read', esv_search: 'read' });
});

test('every required schema property is checked by the validator', () => {
  for (const def of toolDefinitions) {
    const params = def.function.parameters as { required: string[]; properties: Record<string, unknown> };
    for (const key of params.required) assert.ok(key in params.properties, `${key} declared`);
  }
  assert.equal(isPassageInput({}), false);
  assert.equal(isSearchInput({}), false);
});

test('validators accept good input and reject bad input', () => {
  assert.equal(isPassageInput({ reference: 'John 3:16' }), true);
  assert.equal(isPassageInput({ reference: 'John 3:16', include_headings: false }), true);
  assert.equal(isPassageInput({ reference: '  ' }), false);
  assert.equal(isPassageInput({ reference: 'John 3:16', include_headings: 'no' }), false);
  assert.equal(isPassageInput({ reference: 'x'.repeat(501) }), false);

  assert.equal(isSearchInput({ query: 'grace', page: 2, page_size: 100 }), true);
  assert.equal(isSearchInput({ query: 'grace', page_size: 101 }), false);
  assert.equal(isSearchInput({ query: 'grace', page: 0 }), false);
  assert.equal(isSearchInput({ query: 'grace', page: 1.5 }), false);
});

test('validateInput checks input against the named tool', () => {
  const p = createPlugin();
  assert.equal(p.validateInput({ reference: 'Ps 23' }, 'esv_passage'), true);
  assert.equal(p.validateInput({ query: 'shepherd' }, 'esv_search'), true);
  assert.equal(p.validateInput({ query: 'shepherd' }, 'esv_passage'), false);
  assert.equal(p.validateInput({ reference: 'Ps 23' }, 'esv_search'), false);
  assert.equal(p.validateInput({ reference: 'Ps 23' }, 'esv_nope'), false);
  assert.equal(p.validateInput(null, 'esv_passage'), false);
});

// ---------------------------------------------------------------- plugin contract

test('the module has the export shape Quilltap asks of a TOOL_PROVIDER', () => {
  assert.deepEqual(checkExportShape('TOOL_PROVIDER', pluginModule), { ok: true });
});

test('manifest.json passes the SDK manifest schema and matches the plugin', () => {
  const manifest = loadManifest(join(import.meta.dirname, '..'));
  assert.deepEqual(manifest.capabilities, ['TOOL_PROVIDER']);
  assert.equal(manifest.toolConfig?.toolName, createPlugin().metadata.toolName);
});

// ---------------------------------------------------------------- URLs

test('passage URL uses config defaults and lets the call override them', () => {
  const config = readConfig({ apiKey: KEY, includeHeadings: true, includeFootnotes: false });
  const url = new URL(buildPassageUrl({ reference: ' John 3:16 ', include_headings: false }, config));
  assert.equal(url.origin + url.pathname, 'https://api.esv.org/v3/passage/text/');
  assert.equal(url.searchParams.get('q'), 'John 3:16');
  assert.equal(url.searchParams.get('include-headings'), 'false');
  assert.equal(url.searchParams.get('include-footnotes'), 'false');
  assert.equal(url.searchParams.get('include-footnote-body'), 'false');
  assert.equal(url.searchParams.get('include-short-copyright'), 'true');
});

test('search URL carries page and page-size', () => {
  const config = readConfig({ apiKey: KEY, searchPageSize: 10 });
  const a = new URL(buildSearchUrl({ query: '"living water"' }, config));
  assert.equal(a.pathname, '/v3/passage/search/');
  assert.equal(a.searchParams.get('q'), '"living water"');
  assert.equal(a.searchParams.get('page-size'), '10');
  assert.equal(a.searchParams.get('page'), '1');
  const b = new URL(buildSearchUrl({ query: 'x', page: 3, page_size: 50 }, config));
  assert.equal(b.searchParams.get('page-size'), '50');
  assert.equal(b.searchParams.get('page'), '3');
});

// ---------------------------------------------------------------- execution

test('esv_passage sends the token and returns attributed text', async () => {
  const { impl, calls } = fakeFetch(200, PASSAGE_BODY);
  const p = createPlugin(impl);
  const r = await p.executeByName('esv_passage', { reference: 'John 11:35' }, context());
  assert.equal(r.success, true);
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, `Token ${KEY}`);
  assert.match(r.formattedText!, /Jesus wept\. \(ESV\)/);
  assert.match(r.formattedText!, /esv\.org/);
  assert.equal(p.formatResults(r), r.formattedText);
});

test('esv_passage reports an unmatched reference', async () => {
  const { impl } = fakeFetch(200, { ...PASSAGE_BODY, passages: [] });
  const r = await createPlugin(impl).executeByName('esv_passage', { reference: 'Hezekiah 4:1' }, context());
  assert.equal(r.success, false);
  assert.match(r.error!, /No ESV passage matched "Hezekiah 4:1"/);
});

test('esv_search formats results and points to the next page', async () => {
  const { impl } = fakeFetch(200, SEARCH_BODY);
  const r = await createPlugin(impl).executeByName('esv_search', { query: 'living water' }, context());
  assert.equal(r.success, true);
  assert.match(r.formattedText!, /42 results \(page 1 of 3\)/);
  assert.match(r.formattedText!, /^John 7:38 — Whoever believes in me, as the Scripture/m);
  assert.match(r.formattedText!, /page 2/);
});

test('esv_search with no results says so', async () => {
  const { impl } = fakeFetch(200, { page: 1, total_results: 0, total_pages: 0, results: [] });
  const r = await createPlugin(impl).executeByName('esv_search', { query: 'xyzzy' }, context());
  assert.equal(r.success, true);
  assert.equal(r.formattedText, 'No ESV verses matched "xyzzy".');
});

test('HTTP errors become actionable messages', async () => {
  const cases: Array<[number, unknown, RegExp]> = [
    [401, { detail: 'Invalid token.' }, /rejected the API key.*Invalid token.*Settings/],
    [429, { detail: 'Request was throttled.' }, /rate-limiting/],
    [503, 'upstream down', /having trouble \(HTTP 503\).*upstream down/],
  ];
  for (const [status, body, pattern] of cases) {
    const { impl } = fakeFetch(status, body);
    const r = await createPlugin(impl).executeByName('esv_search', { query: 'grace' }, context());
    assert.equal(r.success, false);
    assert.match(r.error!, pattern);
  }
});

test('network failures and timeouts are reported, not thrown', async () => {
  const broken: FetchLike = async () => {
    throw new TypeError('fetch failed');
  };
  const r1 = await createPlugin(broken).executeByName('esv_passage', { reference: 'Ps 1' }, context());
  assert.match(r1.error!, /Could not reach the ESV API: fetch failed/);

  const hang: FetchLike = (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal!.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    });
  const r2 = await createPlugin(hang).executeByName(
    'esv_passage',
    { reference: 'Ps 1' },
    context({ apiKey: KEY, timeoutSeconds: 1 })
  );
  assert.match(r2.error!, /did not answer within 1 seconds/);
});

test('missing key, bad arguments and unknown tools fail without a request', async () => {
  const { impl, calls } = fakeFetch(200, PASSAGE_BODY);
  const p = createPlugin(impl);
  const noKey = await p.executeByName('esv_passage', { reference: 'Ps 1' }, context({}));
  assert.match(noKey.error!, /No ESV API key/);
  const bad = await p.executeByName('esv_search', { query: 'x', page_size: 0 }, context());
  assert.match(bad.error!, /page_size/);
  const unknown = await p.executeByName('esv_audio', {}, context());
  assert.match(unknown.error!, /Unknown tool/);
  assert.equal(calls.length, 0);
});
