/**
 * Bundles the plugin into a single CommonJS file (dist/index.js), then stamps
 * manifest.json and package.json with the plugin contract and SDK version.
 *
 * Quilltap loads plugins with require(), so the format must be 'cjs' — an
 * 'iife' bundle would export nothing. Quilltap lends HOST_PROVIDED_MODULES
 * (@quilltap/plugin-sdk and zod) at load, so they stay external; the plugin
 * imports only types from the SDK, so nothing of it reaches the bundle anyway.
 *
 * Quilltap refuses a plugin without the stamps, and reads package.json's
 * stamp from the npm registry to pick a version it can load.
 */

import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOST_PROVIDED_MODULES, stampManifest, stampPackageJson } from '@quilltap/plugin-sdk';

const __dirname = dirname(fileURLToPath(import.meta.url));

try {
  await esbuild.build({
    entryPoints: [resolve(__dirname, 'src', 'index.ts')],
    bundle: true,
    platform: 'node',
    target: 'node18',
    format: 'cjs',
    outfile: resolve(__dirname, 'dist', 'index.js'),
    external: [
      ...HOST_PROVIDED_MODULES,
      'zod/*',
      ...builtinModules,
      ...builtinModules.map((m) => `node:${m}`),
    ],
    sourcemap: false,
    minify: false,
    treeShaking: true,
    logLevel: 'info',
  });

  for (const [file, stamp] of [
    ['manifest.json', stampManifest],
    ['package.json', stampPackageJson],
  ]) {
    const path = resolve(__dirname, file);
    const stamped = JSON.stringify(stamp(JSON.parse(readFileSync(path, 'utf8'))), null, 2) + '\n';
    if (stamped !== readFileSync(path, 'utf8')) writeFileSync(path, stamped);
  }
} catch (error) {
  console.error('Build failed:', error);
  process.exit(1);
}
