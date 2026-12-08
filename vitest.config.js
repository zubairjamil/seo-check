import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.js', 'tests/calibration/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['src/parse/**', 'src/text/**', 'src/checks/**', 'src/score.js'],
      thresholds: { lines: 90 },
      reporter: ['text-summary', 'html'],
    },
  },
});
