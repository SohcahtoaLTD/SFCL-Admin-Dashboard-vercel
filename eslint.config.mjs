import { defineConfig, globalIgnores } from 'eslint/config';
import boundaries from 'eslint-plugin-boundaries';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    plugins: {
      boundaries,
    },
    settings: {
      'boundaries/include': ['src/**/*'],
      'boundaries/legacy-warnings': false,
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app', partialMatch: false },
        {
          type: 'feature',
          pattern: 'src/features/*',
          capture: ['featureName'],
          partialMatch: false,
        },
        { type: 'ui', pattern: 'src/components/ui', partialMatch: false },
        {
          type: 'layout',
          pattern: 'src/components/layout',
          partialMatch: false,
        },
        { type: 'lib', pattern: 'src/lib', partialMatch: false },
        { type: 'hooks', pattern: 'src/hooks', partialMatch: false },
        { type: 'types', pattern: 'src/types', partialMatch: false },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            {
              from: { element: { type: 'app' } },
              allow: {
                to: {
                  element: {
                    types: {
                      anyOf: ['feature', 'ui', 'layout', 'lib', 'hooks', 'types'],
                    },
                  },
                },
              },
            },
            {
              from: { element: { type: 'feature' } },
              allow: {
                to: {
                  element: [
                    {
                      type: 'feature',
                      captured: {
                        featureName: '{{from.element.captured.featureName}}',
                      },
                    },
                    {
                      type: 'feature',
                      fileInternalPath: '{index,server}.ts',
                    },
                    {
                      types: { anyOf: ['ui', 'lib', 'hooks', 'types'] },
                    },
                  ],
                },
              },
            },
            {
              // shadcn/ui primitives compose sibling primitives
              // (e.g. pagination -> button, alert-dialog -> button).
              from: { element: { type: 'ui' } },
              allow: {
                to: { element: { types: { anyOf: ['ui', 'lib', 'types'] } } },
              },
            },
            {
              from: { element: { type: 'layout' } },
              allow: {
                to: {
                  element: { types: { anyOf: ['ui', 'lib', 'types'] } },
                },
              },
            },
            {
              from: { element: { type: 'lib' } },
              allow: { to: { element: { type: 'types' } } },
            },
            {
              from: { element: { type: 'hooks' } },
              allow: {
                to: { element: { types: { anyOf: ['lib', 'types'] } } },
              },
            },
            {
              disallow: {
                to: {
                  element: {
                    type: 'feature',
                    fileInternalPath: '!{index,server}.ts',
                  },
                },
              },
              message: 'Import features through their public index.ts or server.ts API only.',
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'scripts/**',
  ]),
]);

export default eslintConfig;
