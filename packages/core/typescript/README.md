# Browser modules

Move one module at a time. This directory mirrors the paths in `packages/core`. For example, `src/insights/table.ts` here builds to `packages/core/src/insights/table.js`. Keep the `.js` extension on imports, including dynamic imports. Use `import type` for types. The browser, React, the standalone files and the native command all use the same JavaScript.

1. Move the original JavaScript file here as TypeScript and add its old path to the root `.gitignore`. Stage the move before rebuilding. Edit only the TypeScript copy.
2. Keep the module strict. For a dependency that still uses JavaScript, reuse its declaration or describe the functions you call in a private `.d.ts` here. Remove that private declaration when the dependency moves. Use `Detail` from `src/events.d.ts` for event payloads.
3. For a public declaration, move its types and documentation into the implementation and mark private exports with `@internal`. List the generated declaration and any declarations it imports in [build.mjs](../build.mjs) and ignore the generated paths in Git. Other declarations stay in `dist`.
4. Run `bun run build:core` or `bun run dev` from the repository root. The dev server rebuilds when a TypeScript file changes. Run `bun run check:packages` to verify the packed paths, types, imports and sizes. The full local check rebuilds the core before checking React and the catalog.
