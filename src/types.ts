/**
 * Types for the ESV tool plugin: user configuration, tool inputs, and the
 * shapes the ESV API (https://api.esv.org/docs/) returns.
 */

/** User configuration, as stored by Quilltap from manifest.json's configSchema. */
export interface EsvConfig {
  apiKey: string;
  includeHeadings: boolean;
  includeFootnotes: boolean;
  includeVerseNumbers: boolean;
  searchPageSize: number;
  timeoutSeconds: number;
}

/** Input for the esv_passage tool. */
export interface PassageInput {
  reference: string;
  include_verse_numbers?: boolean;
  include_headings?: boolean;
  include_footnotes?: boolean;
}

/** Input for the esv_search tool. */
export interface SearchInput {
  query: string;
  page?: number;
  page_size?: number;
}

/** One entry of passage_meta in a /v3/passage/text/ response. */
export interface EsvPassageMeta {
  canonical: string;
  chapter_start?: number[];
  chapter_end?: number[];
  prev_verse?: number | null;
  next_verse?: number | null;
  prev_chapter?: number[] | null;
  next_chapter?: number[] | null;
}

/** Response from GET /v3/passage/text/. */
export interface EsvPassageResponse {
  query: string;
  canonical: string;
  parsed: number[][];
  passage_meta: EsvPassageMeta[];
  passages: string[];
}

/** Response from GET /v3/passage/search/. */
export interface EsvSearchResponse {
  page: number;
  total_results: number;
  total_pages: number;
  results: Array<{ reference: string; content: string }>;
}

/** What a tool call hands back before it is wrapped in a ToolExecutionResult. */
export type ToolOutcome<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };
