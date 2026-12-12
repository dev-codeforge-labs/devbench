import js from '@eslint/js';
import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const htmlProperties = ['innerHTML', 'outerHTML'];

export default defineConfig([
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended, angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      'no-restricted-properties': [
        'error',
        ...htmlProperties.map((property) => ({
          property,
          message: 'Render values as text through Angular templates.',
        })),
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'MemberExpression[property.name=/^bypassSecurityTrust/], MemberExpression[computed=true][property.value=/^bypassSecurityTrust/]',
          message: 'Keep Angular sanitization enabled.',
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      '@angular-eslint/template/no-inline-styles': 'off',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'BoundAttribute[name=/^(innerHTML|outerHTML)$/i]',
          message: 'Render values as text through Angular templates.',
        },
      ],
    },
  },
]);
