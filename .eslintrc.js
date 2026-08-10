module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    {
      // Jest's setup file runs inside the test environment, so the `jest` global
      // is available there even though the shared config does not declare it.
      files: ['jest.setup.js'],
      env: {jest: true},
    },
  ],
};
