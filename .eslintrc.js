// .eslintrc.js
module.exports = {
  root: true,
  env: {
    browser: true,
    es2021: true,
    node: true,
  },
  overrides: [
    {
      files: ['src/**/InputBox.jsx', 'src/**/ChatArea.jsx'],
      rules: {
        'sonarjs/cognitive-complexity': 'off',
      },
    },
  ],
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
    'plugin:jsx-a11y/recommended',
    'plugin:import/errors',
    'plugin:import/warnings',
    'plugin:import/react',
    'plugin:sonarjs/recommended',
    'plugin:unicorn/recommended',
    'plugin:prettier/recommended',
  ],
  plugins: [
    'react',
    'react-hooks',
    'jsx-a11y',
    'import',
    'sonarjs',
    'unicorn',
    'prettier',
  ],
  settings: {
    react: {
      version: 'detect',
    },
  },
  rules: {
    // =========================
    //  GENERAL BEST PRACTICES
    // =========================
    'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    'no-console': ['error', { allow: ['warn', 'error'] }],
    'no-debugger': 'error',
    eqeqeq: ['error', 'always'],
    curly: ['error', 'all'],
    'consistent-return': 'error',
    'prefer-const': 'error',
    'no-var': 'error',
    'object-shorthand': ['error', 'always'],
    'prefer-template': 'error',
    'no-magic-numbers': [
      'warn',
      {
        ignore: [0, 1, -1, 100, 500],
        ignoreArrayIndexes: true,
        enforceConst: true,
      },
    ], // allows small & common constants

    //  Code size & complexity limits (more practical)
    'max-lines': ['warn', { max: 600, skipComments: true }],
    'max-depth': ['warn', 4],
    complexity: ['warn', 15], // increased from 10 to 15
    'max-params': ['warn', 5], // slightly more forgiving
    'max-statements': ['warn', 25],

    //  Dev notes
    'no-warning-comments': [
      'warn',
      { terms: ['todo', 'fixme'], location: 'anywhere' },
    ],

    // =========================
    //  REACT BEST PRACTICES
    // =========================
    'react/react-in-jsx-scope': 'off',
    'react/prop-types': 'error',
    'react/jsx-no-duplicate-props': ['error', { ignoreCase: true }],
    'react/jsx-key': 'error',
    'react/self-closing-comp': ['error', { component: true, html: true }],
    'react/jsx-curly-brace-presence': [
      'error',
      { props: 'never', children: 'never' },
    ],
    'react/jsx-sort-props': [
      'warn',
      { callbacksLast: true, shorthandFirst: true },
    ],

    // =========================
    //  REACT HOOKS
    // =========================
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'warn',

    // =========================
    //  IMPORT RULES
    // =========================
    'import/order': [
      'error',
      {
        groups: [
          ['builtin', 'external'],
          ['internal'],
          ['parent', 'sibling', 'index'],
        ],
        pathGroups: [
          {
            pattern: '**/*.{png,jpg,jpeg,gif,svg}',
            group: 'internal',
            position: 'after',
          },
        ],
        pathGroupsExcludedImportTypes: ['react'],
        'newlines-between': 'always',
        alphabetize: { order: 'asc', caseInsensitive: true },
      },
    ],

    'import/newline-after-import': 'error',
    'import/no-duplicates': 'error',
    'import/no-unresolved': 'error',
    'import/no-cycle': 'error',

    // =========================
    //  ACCESSIBILITY
    // =========================
    'jsx-a11y/anchor-is-valid': ['error', { aspects: ['invalidHref'] }],
    'jsx-a11y/no-autofocus': 'error',
    'jsx-a11y/click-events-have-key-events': 'error',

    // =========================
    //  UNICORN
    // =========================
    'unicorn/filename-case': [
      'error',
      {
        cases: { kebabCase: true, pascalCase: true },
      },
    ], // allow both kebab-case & PascalCase for React
    'unicorn/no-null': 'off',
    'unicorn/prevent-abbreviations': 'off',

    // =========================
    //  PRETTIER
    // =========================
    'prettier/prettier': ['error', { endOfLine: 'auto' }],
  },
};
