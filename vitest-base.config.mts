import { defineConfig } from 'vitest/config';

const engineSources = 'src/app/**/engine/**/*.ts';
const excludedSources = ['**/*.spec.ts', '**/*.d.ts'];

export default defineConfig({
  test: {
    environment: 'jsdom',
    coverage: {
      exclude: excludedSources,
      thresholds: { [engineSources]: { lines: 85 } },
    },
  },
});
