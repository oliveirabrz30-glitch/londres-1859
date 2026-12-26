import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const simulationFiles = [
  'src/{engines,simulation,entities,creatures,characters,events,factions,navigation,investigations}/**/*.ts',
];

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      // O estado do mundo é um dicionário por id: remover chaves e afirmar presença é rotina.
      '@typescript-eslint/no-dynamic-delete': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  { files: ['scripts/**'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  { files: ['src/**/*.{ts,tsx}'], languageOptions: { globals: globals.browser } },
  { files: ['src/**/*.tsx'], ...reactHooks.configs.flat.recommended },
  {
    // A simulação é determinística e não conhece a camada de apresentação.
    files: simulationFiles,
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use createRng(seed).' },
        { object: 'Date', property: 'now', message: 'Use o tempo de jogo.' },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: ['react', 'react-dom', 'leaflet', 'pixi.js', 'howler', 'motion'],
        },
      ],
    },
  },
);
