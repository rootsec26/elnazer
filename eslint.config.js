import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist',
      // Deno edge functions — linted by `deno lint`, not ESLint
      'supabase/**',
      // Local-only dev/forensics files (gitignored, never shipped)
      'src/components/DevGodModeOverlay.tsx',
      'src/components/AntiCheatShield.tsx',
      'src/hooks/useSecurityAlerts.ts',
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      // TypeScript strict rules
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      // Disabled: requires typed linting (parserOptions.project) which this config does not enable
      '@typescript-eslint/prefer-optional-chain': 'off',
      // React best practices
      'react-hooks/exhaustive-deps': 'warn',
      // Code quality
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  }
);
