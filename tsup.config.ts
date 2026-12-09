import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: { index: 'src/index.ts' },
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    clean: true,
    target: 'es2020',
    platform: 'neutral',
  },
  {
    entry: { cli: 'src/cli.ts' },
    format: ['esm'],
    target: 'node18',
    platform: 'node',
    banner: { js: '#!/usr/bin/env node' },
  },
  {
    // Browser build used by the demo page in docs/ (no server, no bundler needed).
    entry: { 'blind-cv': 'src/index.ts' },
    format: ['iife'],
    globalName: 'BlindCV',
    outDir: 'docs/vendor',
    outExtension: () => ({ js: '.global.js' }),
    target: 'es2020',
    platform: 'browser',
    minify: true,
  },
]);
