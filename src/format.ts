/**
 * Turns ESV API responses into the plain text the LLM reads.
 */

import type { EsvPassageResponse, EsvSearchResponse, SearchInput } from './types.ts';

/** Crossway asks that each page showing ESV text link to esv.org. */
const ATTRIBUTION = 'Scripture quotations are from the ESV® Bible, © 2001 by Crossway. https://www.esv.org';

export function formatPassage(data: EsvPassageResponse): string {
  const body = data.passages.map((p) => p.trim()).filter(Boolean).join('\n\n');
  return `${body}\n\n${ATTRIBUTION}`;
}

export function formatSearch(data: EsvSearchResponse, input: SearchInput): string {
  const query = input.query.trim();
  if (data.total_results === 0 || data.results.length === 0) {
    if (data.total_results > 0) {
      return `No results on page ${data.page} for "${query}" (there are ${data.total_results} results across ${data.total_pages} pages).`;
    }
    return `No ESV verses matched "${query}".`;
  }

  const lines: string[] = [
    `ESV search for "${query}": ${data.total_results} result${data.total_results === 1 ? '' : 's'}` +
      (data.total_pages > 1 ? ` (page ${data.page} of ${data.total_pages})` : ''),
    '',
  ];
  for (const r of data.results) {
    lines.push(`${r.reference} — ${String(r.content ?? '').replace(/\s+/g, ' ').trim()}`);
  }
  if (data.page < data.total_pages) {
    lines.push('', `More results: call esv_search again with page ${data.page + 1}.`);
  }
  lines.push('', ATTRIBUTION);
  return lines.join('\n');
}
