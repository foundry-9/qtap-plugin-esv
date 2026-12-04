/**
 * Minimal client for the two ESV API endpoints this plugin uses.
 * Docs: https://api.esv.org/docs/passage-text/ and /docs/passage-search/
 *
 * Errors come back as values (never thrown) with messages written for the
 * LLM to relay: they say what went wrong and, where the user can fix it, how.
 */

import type {
  EsvConfig,
  EsvPassageResponse,
  EsvSearchResponse,
  PassageInput,
  SearchInput,
  ToolOutcome,
} from './types.ts';

export const ESV_API_BASE = 'https://api.esv.org/v3';
export const USER_AGENT = '@quilltap/qtap-plugin-esv/1.0.0 (Quilltap plugin)';

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export function buildPassageUrl(input: PassageInput, config: EsvConfig): string {
  const footnotes = input.include_footnotes ?? config.includeFootnotes;
  const params = new URLSearchParams({
    q: input.reference.trim(),
    'include-passage-references': 'true',
    'include-verse-numbers': String(input.include_verse_numbers ?? config.includeVerseNumbers),
    'include-first-verse-numbers': String(input.include_verse_numbers ?? config.includeVerseNumbers),
    'include-footnotes': String(footnotes),
    'include-footnote-body': String(footnotes),
    'include-headings': String(input.include_headings ?? config.includeHeadings),
    // "(ESV)" after each passage satisfies Crossway's attribution requirement.
    'include-short-copyright': 'true',
    'include-copyright': 'false',
    'include-passage-horizontal-lines': 'false',
    'include-heading-horizontal-lines': 'false',
    'include-selahs': 'true',
    'indent-poetry': 'true',
    'line-length': '0',
  });
  return `${ESV_API_BASE}/passage/text/?${params.toString()}`;
}

export function buildSearchUrl(input: SearchInput, config: EsvConfig): string {
  const params = new URLSearchParams({
    q: input.query.trim(),
    'page-size': String(input.page_size ?? config.searchPageSize),
    page: String(input.page ?? 1),
  });
  return `${ESV_API_BASE}/passage/search/?${params.toString()}`;
}

/** Pulls the API's own explanation out of an error body, if it sent one. */
async function readErrorDetail(response: Response): Promise<string> {
  try {
    const text = (await response.text()).trim();
    if (!text) return '';
    try {
      const body = JSON.parse(text) as { detail?: unknown };
      if (typeof body.detail === 'string') return body.detail;
    } catch {
      // Not JSON; fall through to the raw text.
    }
    return text.length > 300 ? `${text.slice(0, 300)}…` : text;
  } catch {
    return '';
  }
}

function describeHttpError(status: number, detail: string): string {
  const suffix = detail ? ` (ESV API said: ${detail})` : '';
  switch (status) {
    case 401:
    case 403:
      return `The ESV API rejected the API key${suffix}. Check the ESV API Key in Settings > Plugins > ESV Bible.`;
    case 404:
      return `The ESV API could not find that${suffix}.`;
    case 429:
      return `The ESV API is rate-limiting requests (limits: 60/minute, 1,000/hour, 5,000/day)${suffix}. Try again shortly.`;
    default:
      if (status >= 500) return `The ESV API is having trouble (HTTP ${status})${suffix}. Try again later.`;
      return `The ESV API returned HTTP ${status}${suffix}.`;
  }
}

async function getJson<T>(
  url: string,
  config: EsvConfig,
  fetchImpl: FetchLike
): Promise<ToolOutcome<T>> {
  if (!config.apiKey) {
    return { ok: false, error: 'No ESV API key is configured. Add one in Settings > Plugins > ESV Bible.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutSeconds * 1000);

  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Authorization: `Token ${config.apiKey}`,
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, error: describeHttpError(response.status, await readErrorDetail(response)) };
    }

    try {
      return { ok: true, data: (await response.json()) as T };
    } catch {
      return { ok: false, error: 'The ESV API sent a response that was not valid JSON.' };
    }
  } catch (error) {
    if (controller.signal.aborted) {
      return { ok: false, error: `The ESV API did not answer within ${config.timeoutSeconds} seconds.` };
    }
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Could not reach the ESV API: ${message}` };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPassage(
  input: PassageInput,
  config: EsvConfig,
  fetchImpl: FetchLike = fetch
): Promise<ToolOutcome<EsvPassageResponse>> {
  const result = await getJson<EsvPassageResponse>(buildPassageUrl(input, config), config, fetchImpl);
  if (!result.ok) return result;

  const passages = Array.isArray(result.data.passages) ? result.data.passages : [];
  if (passages.length === 0 || passages.every((p) => typeof p !== 'string' || p.trim() === '')) {
    return {
      ok: false,
      error: `No ESV passage matched "${input.reference.trim()}". Check the book name, chapter and verse (e.g. "John 3:16").`,
    };
  }
  return { ok: true, data: { ...result.data, passages } };
}

export async function searchPassages(
  input: SearchInput,
  config: EsvConfig,
  fetchImpl: FetchLike = fetch
): Promise<ToolOutcome<EsvSearchResponse>> {
  const result = await getJson<EsvSearchResponse>(buildSearchUrl(input, config), config, fetchImpl);
  if (!result.ok) return result;

  const data = result.data;
  return {
    ok: true,
    data: {
      page: Number(data.page) || 1,
      total_results: Number(data.total_results) || 0,
      total_pages: Number(data.total_pages) || 0,
      results: Array.isArray(data.results) ? data.results : [],
    },
  };
}
