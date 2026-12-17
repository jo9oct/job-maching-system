export default {
  testEnvironment: 'node',

  roots: ['<rootDir>/tests'],

  testMatch: [
    '**/*.test.js',
  ],

  clearMocks: true,

  collectCoverageFrom: [
    'src/**/*.js',
    '!src/server.js',
    '!src/docs/**',
    '!src/database/seeders/**',
  ],

  coverageDirectory: 'coverage',

  coverageReporters: [
    'text',
    'text-summary',
    'lcov',
  ],
};