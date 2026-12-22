import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

/** The only file allowed to touch browser storage. */
const STORAGE_ADAPTER = 'src/repository/localStorageRepository.ts';

const storageGlobals = ['localStorage', 'sessionStorage', 'indexedDB'].map((name) => ({
  name,
  message: 'Only the card repository localStorage adapter may access browser storage.',
}));

const storageProperties = [
  ...['localStorage', 'sessionStorage', 'indexedDB'].map((property) => ({
    property,
    message: 'Only the card repository localStorage adapter may access browser storage.',
  })),
  { object: 'document', property: 'cookie', message: 'Cookies are not used.' },
];

const htmlInjectionProperties = [
  { property: 'innerHTML', message: 'Render user text as React children, never as HTML.' },
  { property: 'outerHTML', message: 'Render user text as React children, never as HTML.' },
];

export default tseslint.config(
  { ignores: ['dist', 'coverage', '.lighthouseci', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { react, 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react/no-danger': 'error',
      'react/jsx-no-target-blank': 'error',
      'no-console': 'error',
      'no-debugger': 'error',
      'no-restricted-globals': ['error', ...storageGlobals],
      'no-restricted-properties': ['error', ...storageProperties, ...htmlInjectionProperties],
      'no-restricted-syntax': [
        'error',
        {
          selector: "AssignmentExpression > MemberExpression[property.name=/^(innerHTML|outerHTML)$/]",
          message: 'Render user text as React children, never as HTML.',
        },
        {
          selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
          message: 'Render user text as React children, never as HTML.',
        },
      ],
    },
  },
  {
    // The adapter is the single storage module; it may use localStorage.
    // Tests named *.storage.test.ts(x) may inspect what it actually stored.
    files: [STORAGE_ADAPTER, STORAGE_ADAPTER.replace(/\.ts$/, '.test.ts'), 'src/**/*.storage.test.{ts,tsx}'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-properties': ['error', ...htmlInjectionProperties],
    },
  },
  {
    files: ['*.config.{js,ts}', 'lighthouse/**/*.{js,cjs}', 'scripts/**/*.{js,mjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off', 'no-console': 'off' },
  },
  {
    // Black-box browser tests: they seed and inspect real browser storage and
    // read (never write) markup to report failures.
    files: ['e2e/**/*.ts'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off' },
  },
);
