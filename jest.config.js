module.exports = {
  preset: 'react-native',
  // Only the React Native component tests run here. The pure-logic specs under
  // src/**/*.spec.ts are Vitest suites — see vitest.config.ts.
  testMatch: ['<rootDir>/__tests__/**/*.test.[jt]s?(x)'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Rendering the whole app tree transforms a lot of files on a cold Babel cache,
  // which comfortably exceeds the 5s default on CI runners.
  testTimeout: 30000,
  // The react-native preset only whitelists react-native/@react-native for Babel
  // transformation. Several runtime deps ship untranspiled ESM, so Jest chokes on
  // their `export` statements unless they are transformed too.
  transformIgnorePatterns: [
    'node_modules/(?!(?:jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-.*|lucide-react-native)',
  ],
};
