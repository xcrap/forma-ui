# Forma UI changelog

## Next

1. The components, the guides and the showcase are online at https://xcrap.github.io/forma-ui/.

## 0.1.0

The first version on npm. One plain number from here on, without previews.

Everything is in one package, `formafui`, in place of `@forma-ui/core`, `@forma-ui/react` and `@forma-ui/tailwind`. In your code, replace `@forma-ui/react` with `formafui/react`, `@forma-ui/tailwind` and `@forma-ui/core` with `formafui`, and remove the override and the archives from your `package.json`. The attributes, variables and events keep their names.

1. `bunx formafui init` adds Forma to a project and writes the import into the stylesheet that imports Tailwind. `bunx formafui install` puts the `fui` command on your computer.
2. `@import 'formafui';` is one line for the Tailwind CLI and for Vite. The long `@layer` line is gone: Forma always comes after the reset of Tailwind and before its utilities. With PostCSS, import `formafui/full.css`.
3. A page without a build step needs two addresses and no installation. The package has the ready-made files in `forma/`.
4. A date range with one locked date lets you choose the other one. Before, both were locked. The calendar refuses days that make no valid range with the locked date, and Clear empties only the date that is free.
5. A composer without a stop button no longer fails with a call stack error when it is busy.
6. A select menu works again after the browser restores a saved copy of the page, as Turbo and htmx do for the Back button.
7. Long tables respond at once. Checking a row or opening a row menu made Chrome style every cell again. In a table with 1,000 rows, it now styles about 60 elements in place of 19,000.
8. `fui build`, `fui check` and the Tailwind import read every text file below a folder that you name with `-i` or `@source`, also in `vendor`, `dist` and `node_modules`. A template that is not UTF-8 no longer stops the build.
9. They also find component names in bound attributes, conditions, joined strings, lazy React imports, Rails `data:` hashes and `dataset` properties. When a name cannot be read, a warning gives the file and the line.
10. The Tailwind CLI prints how many components and files it found, and every build warns when it finds none. `fui check` reports the same warnings as the build.
11. `fui build` reads templates on several threads, which makes large projects about four times as fast.
12. React: a dialog, sheet, palette or menu that is open when `<Activity>` hides its page no longer stays behind and blocks the next one. Dialogs open again with their page.
13. React: components leave a part in `<Suspense>` alone until React has hydrated it. What somebody typed or ticked there in the meantime is kept.

## Before npm

### Preview 5

1. Select All handles empty and disabled groups. Date ranges respect locked fields. Calendar navigation keeps a focusable day when changing months or years. Dropdowns reconnect when you replace the panel.
2. The Tailwind plugin follows local stylesheet imports and explicit template globs. Both CSS build paths protect existing assets. If an asset conflicts, move the existing file or choose another output directory.
3. Watch mode recovers when a source directory disappears and returns. Commented HTML no longer adds styles or behavior. Field and Table ship less JavaScript, and shared modules reuse one export helper.
4. `fui check` flags unresolved dynamic component names and missing Copy button markers. Use `--help --json` with any command.
5. Copied examples keep their actions inside the example. Search finds public guide helpers offline and opens the correct component for exact CSS variable names in the catalog.
6. Accessibility checks wait for the requested preview to mount and identify the section if it fails.

### Previews 1 to 4

**For projects using Forma**

1. The catalog opens in Tailwind mode on a first visit. HTML and React remain available, and the catalog remembers the choice.
2. The [native CLI](README.md#the-fui-command) builds `forma.min.css` and `forma.min.js` from your templates or Tailwind sources. Run `fui build -i ./sources/styles.css -o ./public/` and add `--watch` during development. Keep your existing `data-fui` markup.
3. Standalone HTML projects can replace their entire `forma/` directory with the one in the ZIP. Existing stylesheet and script URLs still work. React 19 projects can continue using `@forma-ui/core/styles.css`.
4. The three package archives, standalone ZIP and offline documentation ZIP share a version. Verify downloads against `SHA256SUMS` before distribution.
5. Tailwind projects can prefix utilities, reset the color palette and use strict TypeScript stylesheet imports. The scanner recognizes components destructured from React namespace imports.
6. Copied Tailwind examples preserve the widths of phone navigation bars and individual statistics.
7. The optional Tailwind package provides theme utilities and state variants. Existing CSS commands still work. The package forwards `fui build` to the installed native CLI.
8. Find examples offline with `fui search` and `fui docs`. Run `fui check` with your usual inputs to inspect a build without writing files. [Coding agent support](README.md#offline-examples-and-coding-agents) includes a versioned JSON catalog, Markdown for each example and an optional project skill.

**For contributors**

Edit component styles in `packages/core/tailwind/`. Run `bun run build:styles` to regenerate the plain CSS modules. The development server also does this when you edit a component stylesheet.
