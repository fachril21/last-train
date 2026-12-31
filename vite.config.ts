import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // path relatif supaya bisa dipasang di itch.io
  build: { rolldownOptions: { input: { game: 'index.html', malam1: 'malam-1.html' } }, chunkSizeWarningLimit: 900 },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 15_000, // tes yang membuat puluhan perjalanan butuh 3-5 detik, lebih lama saat komputer sibuk
    coverage: { provider: 'v8', include: ['src/core/**', 'src/tokyo/core/**'], thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 } },
  },
});
