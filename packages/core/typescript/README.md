# Browser core

Edit the implementation here. The folders mirror the public JavaScript paths in `packages/core`. For example, `src/insights/table.ts` builds to `packages/core/src/insights/table.js`. Write `.js` on all relative imports, including dynamic imports, and use `import type` for types. The five modules in `src/rich/editor-engine-source` build together with ProseMirror into the optional `src/rich/editor-engine.js`.

1. Run `bun run build:core` to check strict TypeScript and generate the browser modules. The dev server also rebuilds after a TypeScript edit. React, plain HTML, the ready made files and the native command use the same JavaScript.
2. Use the event details in `src/events.d.ts`. Put internal types with their implementation. Only public declarations listed in [build.mjs](../build.mjs) are copied from the compiler output. Mark private exports of those modules with `@internal` and ignore generated paths in Git. [contracts.d.ts](contracts.d.ts) checks the documented entry points against their implementations.
3. Run `bun run check:packages` to verify the packed paths, types, imports and sizes. Run `bun run check` once before committing. Consumers need no TypeScript tooling.
