/**
 * Tool definitions (OpenAI function format) and their input validators.
 *
 * The JSON Schemas below and the validators must agree; test/tools.test.ts
 * checks both against the same fixtures. (Quilltap's bundled plugins derive
 * the schema from Zod, but an npm-installed plugin cannot borrow the host's
 * zod, and bundling it would add ~250 KB for two small schemas.)
 */

import type { UniversalTool } from '@quilltap/plugin-sdk';
import { MAX_PAGE_SIZE } from './config.ts';
import type { PassageInput, SearchInput } from './types.ts';

export const PASSAGE_TOOL = 'esv_passage';
export const SEARCH_TOOL = 'esv_search';
export const TOOL_NAMES = [PASSAGE_TOOL, SEARCH_TOOL] as const;

/** Longest reference or query accepted; keeps a runaway argument off the wire. */
export const MAX_QUERY_LENGTH = 500;

export const passageToolDefinition: UniversalTool = {
  type: 'function',
  function: {
    name: PASSAGE_TOOL,
    description: `Fetch the exact text of one or more passages from the ESV (English Standard Version) Bible.
Use this whenever you quote or need the wording of Scripture, rather than quoting from memory.
Accepts ordinary references ("John 3:16", "Romans 8:28-39", "Psalm 23", "Gen 1-2"), abbreviations ("jn3.16"), and several passages separated by semicolons ("John 1:1-5; Hebrews 1:1-3").
Limit: at most 500 verses or half of a book per request.`,
    parameters: {
      type: 'object',
      properties: {
        reference: {
          type: 'string',
          description: 'The Bible reference(s) to fetch, e.g. "John 3:16-18" or "Psalm 23; Psalm 121".',
        },
        include_verse_numbers: {
          type: 'boolean',
          description: 'Include [n] verse numbers. Defaults to the user\'s setting.',
        },
        include_headings: {
          type: 'boolean',
          description: 'Include section headings. Defaults to the user\'s setting.',
        },
        include_footnotes: {
          type: 'boolean',
          description: 'Include footnotes (textual and translation notes). Defaults to the user\'s setting.',
        },
      },
      required: ['reference'],
    },
  },
};

export const searchToolDefinition: UniversalTool = {
  type: 'function',
  function: {
    name: SEARCH_TOOL,
    description: `Search the full text of the ESV (English Standard Version) Bible for words or phrases.
Returns matching verse references with their text. Wrap a phrase in double quotes to match it exactly ("\\"living water\\"").
Use this to find where the Bible says something; use ${PASSAGE_TOOL} to read a passage once you know its reference.`,
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Words or a quoted phrase to search for, e.g. "faith hope love" or "\\"the Word became flesh\\"".',
        },
        page: {
          type: 'integer',
          minimum: 1,
          description: 'Page of results to return, starting at 1. Default 1.',
        },
        page_size: {
          type: 'integer',
          minimum: 1,
          maximum: MAX_PAGE_SIZE,
          description: `Results per page, 1-${MAX_PAGE_SIZE}. Defaults to the user's setting (usually 20).`,
        },
      },
      required: ['query'],
    },
  },
};

export const toolDefinitions: UniversalTool[] = [passageToolDefinition, searchToolDefinition];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonBlankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= MAX_QUERY_LENGTH;
}

function isOptionalBoolean(value: unknown): boolean {
  return value === undefined || typeof value === 'boolean';
}

function isOptionalInteger(value: unknown, min: number, max: number): boolean {
  return value === undefined || (Number.isInteger(value) && (value as number) >= min && (value as number) <= max);
}

export function isPassageInput(input: unknown): input is PassageInput {
  return (
    isRecord(input) &&
    isNonBlankString(input.reference) &&
    isOptionalBoolean(input.include_verse_numbers) &&
    isOptionalBoolean(input.include_headings) &&
    isOptionalBoolean(input.include_footnotes)
  );
}

export function isSearchInput(input: unknown): input is SearchInput {
  return (
    isRecord(input) &&
    isNonBlankString(input.query) &&
    isOptionalInteger(input.page, 1, Number.MAX_SAFE_INTEGER) &&
    isOptionalInteger(input.page_size, 1, MAX_PAGE_SIZE)
  );
}

/**
 * Whether `input` is acceptable for the named tool. Quilltap calls
 * validateInput with the tool name before executeByName; an unknown tool
 * name is never valid.
 */
export function isValidInputFor(toolName: string, input: unknown): boolean {
  if (toolName === PASSAGE_TOOL) return isPassageInput(input);
  if (toolName === SEARCH_TOOL) return isSearchInput(input);
  return false;
}

/** A sentence telling the model what was wrong with its arguments. */
export function describeInputProblem(toolName: string, input: unknown): string {
  if (!isRecord(input)) return 'Arguments must be a JSON object.';
  if (toolName === PASSAGE_TOOL) {
    if (!isNonBlankString(input.reference)) {
      return `"reference" must be a non-empty string of at most ${MAX_QUERY_LENGTH} characters, e.g. "John 3:16".`;
    }
    return '"include_verse_numbers", "include_headings" and "include_footnotes" must be true or false when given.';
  }
  if (!isNonBlankString(input.query)) {
    return `"query" must be a non-empty string of at most ${MAX_QUERY_LENGTH} characters.`;
  }
  if (!isOptionalInteger(input.page, 1, Number.MAX_SAFE_INTEGER)) {
    return '"page" must be a whole number of 1 or more.';
  }
  return `"page_size" must be a whole number from 1 to ${MAX_PAGE_SIZE}.`;
}
