import { defineConfig } from 'vitest/config';

/**
 * Pure-logic specs (offline event store, sync engine, upload queue) run under
 * Vitest in a plain Node environment — they exercise no React Native renderer,
 * only mocked native modules. The React Native component smoke test in
 * `__tests__/` stays on Jest, which owns the `react-native` preset.
 */
export default defineConfig({
  // `__DEV__` is injected by Metro at bundle time; Node has no such global, and
  // src/config reads it at module load. Tests run against the release branch.
  define: {
    __DEV__: 'false',
  },
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    server: {
      deps: {
        // react-native ships untranspiled ESM; inline it so Vite transforms it.
        inline: ['react-native'],
      },
    },
  },
});
