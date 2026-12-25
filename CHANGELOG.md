# Forma UI changelog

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
