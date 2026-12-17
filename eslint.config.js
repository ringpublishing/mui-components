import { config, FILES_JS, FILES_TS } from '@ringieraxelspringer/eslint-config';
import prettier from 'eslint-config-prettier/flat';

/**
 * Atomic Design import boundaries: files in `files` may not import modules matching `group`.
 * Type-only imports are allowed.
 */
const importBoundary = (files, group, message) => ({
    files,
    rules: {
        '@typescript-eslint/no-restricted-imports': [
            'error',
            {
                patterns: [{ group, message, allowTypeImports: true }],
            },
        ],
    },
});

export default [
    ...config({ useReact: true }),
    prettier,
    {
        files: [FILES_JS, FILES_TS],
        rules: {
            'react-hooks/rules-of-hooks': 'off',
        },
    },
    {
        files: ['tests/**/*.{ts,tsx}'],
        rules: {
            '@typescript-eslint/no-unused-expressions': 'error',
        },
    },
    importBoundary(
        ['src/components/Atoms/**'],
        ['**/Molecules/**', '**/Organisms/**', '**/Templates/**', '**/internal/**'],
        'Atoms import only atoms, helpers and MUI.',
    ),
    importBoundary(
        ['src/components/Molecules/**'],
        ['**/Organisms/**', '**/Templates/**'],
        'Molecules import only atoms, molecules, internal, helpers and MUI.',
    ),
    importBoundary(['src/components/Organisms/**'], ['**/Templates/**'], 'Organisms do not import templates.'),
    importBoundary(
        ['src/components/internal/**'],
        ['**/Organisms/**', '**/Templates/**'],
        'internal/ imports at most molecules.',
    ),
    importBoundary(
        ['src/helpers/**', 'src/theme/**', 'src/icons/**', 'src/types.ts'],
        ['**/components/**'],
        'helpers, theme, icons and types do not import components.',
    ),
];
