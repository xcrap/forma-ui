# Forma UI changelog

## Next preview

1. A date range with one locked date lets you choose the other one. Preview 5 locked both. The calendar refuses days that make no valid range with the locked date, and Clear empties only the date that is free.
2. A composer without a stop button no longer fails with a call stack error when it is busy.
3. A select menu works again after the browser restores a saved copy of the page, as Turbo and htmx do for the Back button.
4. Long tables respond at once. Checking a row or opening a row menu made Chrome style every cell again. In a table with 1,000 rows, it now styles about 60 elements in place of 19,000.
5. The start page and the guides show the Tailwind import that fits your build: `auto.css` for the Tailwind CLI, the full import for Vite and other bundlers. The React guide has its own lines for Tailwind.
6. `fui build`, `fui check` and `auto.css` read every text file below a folder that you name with `-i` or `@source`, also in `vendor`, `dist` and `node_modules`. A template that is not UTF-8 no longer stops the build.
7. They also find component names in bound attributes, conditions, joined strings, lazy React imports, Rails `data:` hashes and `dataset` properties. When a name cannot be read, a warning gives the file and the line.
8. `auto.css` prints how many components and files it found, and every build warns when it finds none. `fui check` reports the same warnings as the build.
9. `fui build` reads templates on several threads, which makes large projects about four times as fast.
10. React: a dialog, sheet, palette or menu that is open when `<Activity>` hides its page no longer stays behind and blocks the next one. Dialogs open again with their page.
11. React: components leave a part in `<Suspense>` alone until React has hydrated it. What somebody typed or ticked there in the meantime is kept.

## 0.1.0-preview.5

Install the CLI and package archives together from the [same preview](README.md#use-forma-in-a-project). Each preview now has its own version, so `fui info` can flag older packages.

1. Select All handles empty and disabled groups. Date ranges respect locked fields. Calendar navigation keeps a focusable day when changing months or years. Dropdowns reconnect when you replace the panel.
2. The Tailwind plugin follows local stylesheet imports and explicit template globs. Both CSS build paths protect existing assets. If an asset conflicts, move the existing file or choose another output directory.
3. Watch mode recovers when a source directory disappears and returns. Commented HTML no longer adds styles or behavior. Field and Table ship less JavaScript, and shared modules reuse one export helper.
4. `fui check` flags unresolved dynamic component names and missing Copy button markers. Use `--help --json` with any command.
5. Copied examples keep their actions inside the example. Search finds public guide helpers offline and opens the correct component for exact CSS variable names in the catalog.
6. Accessibility checks wait for the requested preview to mount and identify the section if it fails.

## 0.1.0

Preview available as archives. The [installation guide](README.md#use-forma-in-a-project) explains how to install them with Bun before the first npm release.

### For projects using Forma

1. The catalog opens in Tailwind mode on a first visit. HTML and React remain available, and the catalog remembers the choice.
2. The [native CLI](README.md#install-the-cli-once) builds `forma.min.css` and `forma.min.js` from your templates or Tailwind sources. Run `fui build -i ./sources/styles.css -o ./public/` and add `--watch` during development. Keep your existing `data-fui` markup.
3. Standalone HTML projects can replace their entire `forma/` directory with the one in the ZIP. Existing stylesheet and script URLs still work. React 19 projects can continue using `@forma-ui/core/styles.css`.
4. The three package archives, standalone ZIP and offline documentation ZIP share a version. Verify downloads against `SHA256SUMS` before distribution.
5. Tailwind projects can prefix utilities, reset the color palette and use strict TypeScript stylesheet imports. The scanner recognizes components destructured from React namespace imports.
6. Copied Tailwind examples preserve the widths of phone navigation bars and individual statistics.
7. The optional [Tailwind package](packages/tailwind/README.md#install-the-packages) provides theme utilities and state variants. Existing CSS commands still work. The package forwards `fui build` to the installed native CLI.
8. Find examples offline with `fui search` and `fui docs`. Run `fui check` with your usual inputs to inspect a build without writing files. [Coding agent support](README.md#offline-examples-and-coding-agents) includes a versioned JSON catalog, Markdown for each example and an optional project skill.

### For contributors

Edit component styles in `packages/core/tailwind/`. Run `bun run build:styles` to regenerate the plain CSS modules. The development server also does this when you edit a component stylesheet.
