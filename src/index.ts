/**
 * ESV Bible tool plugin for Quilltap.
 *
 * Gives characters in the Salon two read-only tools backed by Crossway's ESV
 * API (https://api.esv.org):
 *   - esv_passage: fetch passage text by reference
 *   - esv_search:  full-text search of the ESV
 *
 * Both stay hidden from the LLM until the user enters an ESV API key in
 * Settings > Plugins > ESV Bible (isConfigured).
 *
 * @module @quilltap/qtap-plugin-esv
 */

import type {
  ToolEffect,
  ToolExecutionContext,
  ToolExecutionResult,
  ToolPlugin,
  UniversalTool,
} from '@quilltap/plugin-sdk';
import { DEFAULT_CONFIG, normalizeApiKey, readConfig } from './config.ts';
import { fetchPassage, searchPassages, type FetchLike } from './esv-client.ts';
import { formatPassage, formatSearch } from './format.ts';
import {
  PASSAGE_TOOL,
  SEARCH_TOOL,
  describeInputProblem,
  isPassageInput,
  isSearchInput,
  isValidInputFor,
  toolDefinitions,
} from './tools.ts';

function failure(error: string): ToolExecutionResult {
  return { success: false, error, formattedText: error };
}

/**
 * Builds the plugin. `fetchImpl` is injectable for tests; at runtime
 * the global fetch (Node 18+) is used.
 */
export function createPlugin(fetchImpl?: FetchLike): ToolPlugin {
  // Resolve fetch at call time, not load time, so a test or host can patch it.
  const doFetch: FetchLike = fetchImpl ?? ((url, init) => fetch(url, init));

  return {
    metadata: {
      toolName: 'esv',
      displayName: 'ESV Bible',
      description: 'Fetch and search passages of the ESV Bible',
      category: 'Reference',
    },

    async getToolDefinitions(_config: Record<string, unknown>): Promise<UniversalTool[]> {
      return toolDefinitions;
    },

    /** Both tools only read from the ESV API. */
    getToolEffects(_config: Record<string, unknown>): Record<string, ToolEffect> {
      return { [PASSAGE_TOOL]: 'read', [SEARCH_TOOL]: 'read' };
    },

    async executeByName(
      toolName: string,
      input: Record<string, unknown>,
      context: ToolExecutionContext
    ): Promise<ToolExecutionResult> {
      const config = readConfig(context.toolConfig);

      if (toolName === PASSAGE_TOOL) {
        if (!isPassageInput(input)) {
          return failure(`Invalid arguments for ${PASSAGE_TOOL}: ${describeInputProblem(toolName, input)}`);
        }
        const outcome = await fetchPassage(input, config, doFetch);
        if (!outcome.ok) return failure(outcome.error);
        return {
          success: true,
          result: outcome.data,
          formattedText: formatPassage(outcome.data),
          metadata: { reference: input.reference, canonical: outcome.data.canonical },
        };
      }

      if (toolName === SEARCH_TOOL) {
        if (!isSearchInput(input)) {
          return failure(`Invalid arguments for ${SEARCH_TOOL}: ${describeInputProblem(toolName, input)}`);
        }
        const outcome = await searchPassages(input, config, doFetch);
        if (!outcome.ok) return failure(outcome.error);
        return {
          success: true,
          result: outcome.data,
          formattedText: formatSearch(outcome.data, input),
          metadata: {
            query: input.query,
            page: outcome.data.page,
            totalResults: outcome.data.total_results,
          },
        };
      }

      return failure(`Unknown tool: ${toolName}. This plugin provides ${PASSAGE_TOOL} and ${SEARCH_TOOL}.`);
    },

    validateInput(input: unknown, toolName: string): boolean {
      return isValidInputFor(toolName, input);
    },

    formatResults(result: ToolExecutionResult): string {
      if (result.formattedText) return result.formattedText;
      if (!result.success) return result.error ?? 'The ESV tool failed.';
      return JSON.stringify(result.result, null, 2);
    },

    /** Without an API key the tools are not offered to the LLM at all. */
    isConfigured(config: Record<string, unknown>): boolean {
      return normalizeApiKey(config?.apiKey).length > 0;
    },

    getDefaultConfig(): Record<string, unknown> {
      return { ...DEFAULT_CONFIG };
    },
  };
}

export const plugin: ToolPlugin = createPlugin();

const pluginExport = { plugin };
export default pluginExport;
