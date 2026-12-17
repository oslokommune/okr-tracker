import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import vue from 'eslint-plugin-vue';
import globals from 'globals';

export default defineConfig([
  { files: ['**/*.{js,vue,gs}'] },
  js.configs.recommended,
  vue.configs['flat/recommended'],
  // Keep after the other presets in order to override conflicting rules.
  prettierRecommended,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node, ...globals.vitest },
    },
    rules: {
      'array-callback-return': 'error',
      'consistent-return': 'error',
      curly: ['error', 'all'],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-duplicate-imports': 'error',
      'no-promise-executor-return': 'error',
      'no-return-assign': 'error',
      'no-shadow': 'error',
      'no-throw-literal': 'error',
      'no-unused-expressions': 'error',
      'no-unused-vars': ['error', { caughtErrors: 'none', ignoreRestSiblings: true }],
      'no-var': 'error',
      'object-shorthand': 'error',
      'prefer-const': 'error',
      'prefer-template': 'error',
      'vue/no-v-html': 'off',
      // TODO: Re-enable and lint this rule separately.
      'vue/multi-word-component-names': 'off',
      'vue/component-name-in-template-casing': [
        'error',
        'PascalCase',
        { registeredComponentsOnly: true },
      ],
      'vue/v-on-event-hyphenation': ['warn', 'always', { ignore: ['onClick'] }],
      // Punkt Elements (web components) expose camelCase properties.
      'vue/attribute-hyphenation': ['warn', 'always', { ignoreTags: ['/^pkt-/'] }],
      'vue/require-explicit-emits': 'off',
    },
  },
]);
