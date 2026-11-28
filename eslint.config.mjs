import js from '@eslint/js';

export default [
  {
    ignores: ['dist/**', 'dev-dist/**', 'node_modules/**', 'data/**', '.playwright-cli/**'],
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    ...js.configs.recommended,
  },
];
