/**
 * Bundles the plugin into a single CommonJS file (dist/index.js).
 *
 * Quilltap loads plugins with require(), so the format must be 'cjs' — an
 * 'iife' bundle would export nothing. The plugin has no runtime dependencies:
 * @quilltap/plugin-types is types-only and is erased at build time.
 */

import * as esbuild from 'esbuild';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

try {
  await esbuild.build({
    entryPoints: [resolve(__dirname, 'src', 'index.ts')],
    bundle: true,
    platform: 'node',
    target: 'node18',
    format: 'cjs',
    outfile: resolve(__dirname, 'dist', 'index.js'),
    external: ['@quilltap/plugin-types'],
    sourcemap: false,
    minify: false,
    treeShaking: true,
    logLevel: 'info',
  });
} catch (error) {
  console.error('Build failed:', error);
  process.exit(1);
}
