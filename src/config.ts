/**
 * Reads the stored plugin configuration defensively: Quilltap hands it over as
 * Record<string, unknown>, and a value may be missing, mistyped, or (for
 * numbers entered in a form) a numeric string.
 */

import type { EsvConfig } from './types.ts';

export const DEFAULT_CONFIG: EsvConfig = {
  apiKey: '',
  includeHeadings: true,
  includeFootnotes: false,
  includeVerseNumbers: true,
  searchPageSize: 20,
  timeoutSeconds: 15,
};

/** The ESV search endpoint caps page-size at 100. */
export const MAX_PAGE_SIZE = 100;
export const MAX_TIMEOUT_SECONDS = 60;

function readBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return fallback;
}

function readInteger(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.trunc(n), min), max);
}

/**
 * Accepts the key with or without a leading "Token " (the ESV site shows the
 * full header value in some places), and trims stray whitespace from pasting.
 */
export function normalizeApiKey(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^Token(\s+|$)/i, '').trim();
}

export function readConfig(raw: Record<string, unknown> | undefined): EsvConfig {
  const c = raw ?? {};
  return {
    apiKey: normalizeApiKey(c.apiKey),
    includeHeadings: readBoolean(c.includeHeadings, DEFAULT_CONFIG.includeHeadings),
    includeFootnotes: readBoolean(c.includeFootnotes, DEFAULT_CONFIG.includeFootnotes),
    includeVerseNumbers: readBoolean(c.includeVerseNumbers, DEFAULT_CONFIG.includeVerseNumbers),
    searchPageSize: readInteger(c.searchPageSize, DEFAULT_CONFIG.searchPageSize, 1, MAX_PAGE_SIZE),
    timeoutSeconds: readInteger(c.timeoutSeconds, DEFAULT_CONFIG.timeoutSeconds, 1, MAX_TIMEOUT_SECONDS),
  };
}
