import { defineConfig } from 'vitest/config';

const engineSources = 'src/app/**/engine/**/*.ts';
const excludedSources = ['**/*.spec.ts', '**/*.d.ts'];

export default defineConfig({
  test: {
    environment: 'jsdom',
    // Keep jsdom startup from competing with editor loads and timed parser tests on Windows.
    maxWorkers: process.platform === 'win32' ? 1 : undefined,
    coverage: {
      exclude: excludedSources,
      thresholds: { [engineSources]: { lines: 85 } },
    },
  },
});
