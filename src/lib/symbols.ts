/** Semantic symbols shared by the website, content validation, and social card. */
export const symbolPaths = {
  interface: [
    'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z',
    'M3 9h18M8 9v11',
  ],
  intelligence: [
    'M12 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM5 16a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM19 16a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
    'm10.7 7.6-4.4 8.8m7-8.8 4.4 8.8M7.5 18.5h9',
  ],
  infrastructure: [
    'M5 3h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM5 14h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Z',
    'M7 6.5h.01M7 17.5h.01M12 6.5h5M12 17.5h5',
  ],
  question: ['M8 7a4 4 0 0 1 8 0c0 3-4 3-4 6M12 19h.01'],
  tradeoffs: ['M12 21v-6a8 8 0 0 0-8-8M12 15a8 8 0 0 1 8-8', 'm7 3-4 4 4 4m10-8 4 4-4 4'],
  ownership: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', 'm8 12 3 3 5-6'],
  healthcare: ['M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z'],
  chart: ['M3 3v18h18', 'm6 15 5-5 4 3 6-7M16 6h5v5'],
  loading: ['M21 12a9 9 0 1 1-9-9'],
} as const;

export type SymbolName = keyof typeof symbolPaths;

export function isSymbolName(value: unknown): value is SymbolName {
  return typeof value === 'string' && Object.hasOwn(symbolPaths, value);
}
