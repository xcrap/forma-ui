// The published entry points document the public subset of the implementation.
// Check them here without widening the API or pulling private declarations into the package.
type Implements<Public, Source extends Public> = Source;
export type Contracts = [
  Implements<typeof import('../src/index.js'), typeof import('./src/index.js')>,
  Implements<typeof import('../src/behaviors.js'), typeof import('./src/behaviors.js')>,
  Implements<typeof import('../src/theme.js'), typeof import('./src/theme.js')>,
  Implements<typeof import('../src/words.js'), typeof import('./src/words.js')>,
  Implements<typeof import('../src/composing.js'), typeof import('./src/composing.js')>,
];
