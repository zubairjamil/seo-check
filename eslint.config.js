import js from '@eslint/js';
import globals from 'globals';

// Security bans from SPEC section 10: nothing pasted may run.
const bannedSyntax = [
  {
    selector: "AssignmentExpression[left.property.name='innerHTML']",
    message: 'innerHTML is banned. Use createElement + textContent.',
  },
  {
    selector: "AssignmentExpression[left.property.name='outerHTML']",
    message: 'outerHTML is banned.',
  },
  {
    selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
    message: 'insertAdjacentHTML is banned.',
  },
  {
    selector: "CallExpression[callee.object.name='document'][callee.property.name=/^write(ln)?$/]",
    message: 'document.write is banned.',
  },
  { selector: "NewExpression[callee.name='Function']", message: 'new Function() is banned.' },
  {
    selector: "CallExpression[callee.property.name='setHTMLUnsafe']",
    message: 'setHTMLUnsafe is banned.',
  },
];

export default [
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.worker },
    },
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-script-url': 'error',
      'no-restricted-syntax': ['error', ...bannedSyntax],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['tests/**/*.js', '*.config.js', 'scripts/**/*.{js,mjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    // Tests feed javascript: links in on purpose to prove they are neutralised.
    rules: { 'no-script-url': 'off' },
  },
];
