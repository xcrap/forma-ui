# Forma UI changelog

## 0.1.0

Unpublished preview. The [installation guide](README.md#use-forma-in-a-project) explains how to install the archives.

### For projects using Forma

1. The catalog opens in Tailwind mode on a first visit. HTML and React remain available, and the catalog remembers the choice.
2. The new `@forma-ui/tailwind` package provides theme utilities, state variants and the `fui` command for selecting component styles. To switch, replace your standalone stylesheet with the [Tailwind entry](packages/tailwind/README.md#start-in-a-tailwind-app). Keep your existing `data-fui` markup and JavaScript setup.
3. Standalone HTML projects can replace their entire `forma/` directory with the one in the ZIP. Existing stylesheet and script URLs still work. React 19 projects can continue using `@forma-ui/core/styles.css`.
4. The three npm archives and the standalone ZIP share a version. Verify downloads against `SHA256SUMS` before distribution.

### For contributors

Edit component styles in `packages/core/tailwind/`. Run `npm run build:styles` to regenerate the plain CSS modules. The development server also does this when you edit a component stylesheet.
