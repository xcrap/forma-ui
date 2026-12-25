# Forma UI for Tailwind CSS

Made by [Cesar Couto](https://www.cesarcouto.com). [MIT license](LICENSE).

This pre-alpha package uses Tailwind CSS 4.3.5 or later in the 4.x series. Forma supports Chrome and Edge 123, Firefox 125, Safari 17.5 and newer. Use Node.js 22.18 or newer for the optional JavaScript scanner.

## Offline reference

Run `fui docs tabs --format tailwind` with the [native CLI](https://github.com/xcrap/forma-ui#install-the-cli-once). Use `fui search "confirm delete"` to find an example or `fui check -i ./src` to inspect a source directory. See the [coding agent guide](https://github.com/xcrap/forma-ui#offline-examples-and-coding-agents) for JSON output and the optional skill. The [release downloads](https://github.com/xcrap/forma-ui/releases) include the complete Markdown reference in the docs ZIP.

## Native CLI

For a separate `forma.min.css` and `forma.min.js` with only the components your templates use, [install the native CLI once](https://github.com/xcrap/forma-ui#install-the-cli-once) and run this in your project.

```sh
fui build -i ./sources/styles.css -o ./public/
```

Forma reads your `@source` paths. Keep your existing Tailwind build for utilities. Add `--watch` during development. For plain HTML use `fui build -i "./templates/**/*.html" -o ./public/`.

Link the generated files before your compiled Tailwind stylesheet. Skip the script for static components. Deploy `forma-assets/` beside the CSS.

```html
<link rel="stylesheet" href="/forma.min.css" />
<script defer src="/forma.min.js"></script>
```

Standard Tailwind utilities work without this package. For catalog utilities like `text-fui-muted`, install the packages below and add `@import '@forma-ui/tailwind/tokens.css';` after your Tailwind import. For sites without a build step, use the [standalone ZIP](https://github.com/xcrap/forma-ui/releases).

## Install the packages

Before the first public release, run `bun install` and `bun run pack:release` in the Forma UI workspace. Copy the core and Tailwind archives from `dist/release` into your app. For React 19, add the matching React archive to the `bun add` line.

Keep the archives next to your app’s `package.json` for future installs. The first command tells Bun to resolve the shared core dependency from the local archive.

```sh
bun pm pkg set overrides.@forma-ui/core=./forma-ui-core-0.1.0-preview.5.tgz
bun add ./forma-ui-core-0.1.0-preview.5.tgz ./forma-ui-tailwind-0.1.0-preview.5.tgz
```

When switching to registry versions, remove the local override with `bun pm pkg delete overrides.@forma-ui/core`.

## Tailwind CLI with Bun and PHP

Use this setup in place of the native CLI to bundle Forma into your own stylesheet and select JavaScript behaviors manually. Add one import to your existing stylesheet, immediately after Tailwind and before any `@source` or `@plugin` rules. Keep your own source paths. This example uses `src/site.css` to scan PHP templates and files in `src/`.

```css
@import 'tailwindcss' source(none);
@import '@forma-ui/tailwind/auto.css';

@source '../templates/**/*.php';
@source './**/*.{html,js,tsx}';
```

Keep your existing `bun run dev` and `bun run build` scripts. The import handles selection during the Tailwind build. There is no separate stylesheet to generate.

1. With `--watch`, Forma includes every component so you can add new markup while the server is running.
2. A normal build scans the text files in the stylesheet’s `@source` paths for `data-fui` names and Forma imports. It keeps matching components, their dependencies and shared styles, and prints how many components and files it found. Write complete component names in your templates so the scanner can see them, also in a condition such as `open ? 'card' : 'table'`. Where PHP fills a name in, the build tells you the file and the line.
3. Forma copies fonts and icons into `forma-assets/` beside the output CSS. For example, deploy `public/css/site.css` together with `public/css/forma-assets/`.

If PHP or a CMS supplies component names at runtime, add a safelist in the same stylesheet. For example, this keeps the styles for dialogs and toasts.

```css
@source inline("fui-dialog fui-toast");
```

A Save button inside a form needs no JavaScript.

```html
<button type="submit" data-fui="button" class="rounded-fui-full">Save</button>
```

For an interactive dialog, put the trigger and dialog in your template.

```html
<button type="button" data-fui="button" class="rounded-fui-full" data-dialog-open="review">
  Review article
</button>

<dialog data-fui="dialog" id="review" aria-labelledby="review-title">
  <h2 id="review-title">Article review</h2>
  <p class="text-fui-muted">Check the byline and photo credit before publishing.</p>
  <button type="button" data-fui="button" data-dialog-close>Done</button>
</dialog>
```

In the JavaScript entry that Bun builds, such as `src/site.js`, import only the dialog behavior.

```js
import { enhanceWith, dialogBehaviors } from '@forma-ui/core/behaviors';

enhanceWith(dialogBehaviors);
```

For multiple components, import each behavior list and combine them in one call. For example, add `dropdownBehaviors` to the same import and use `enhanceWith([...dialogBehaviors, ...dropdownBehaviors]);`. React components attach their own behavior and accept `className`.

## Plain HTML and PHP

The older JavaScript scanner in this package generates CSS only. To use it, install the same core and Tailwind archives with Bun. Run `bun run fui` in your project to scan templates and write ready CSS to `public/forma.css` with assets in `public/forma-assets/`. Use `bun run fui --watch` to rebuild on edits. Neither command compiles Tailwind.

Replace the original stylesheet link with this one.

```html
<link rel="stylesheet" href="/forma.css" />
```

For interactive HTML without a JavaScript bundler, keep the standalone ZIP’s `forma/` directory in your public folder and call `enhance()` once.

```html
<script type="module">
  import { enhance } from '/forma/src/index.js';
  enhance();
</script>
```

## Full CSS import

For bundlers that resolve CSS assets, use this entry in place of the automatic import to include every component. The layer order lets Tailwind utilities override the component defaults.

```css
@layer theme, base, fui.tokens, fui.looks, fui.components, components, utilities;
@import 'tailwindcss';
@import '@forma-ui/tailwind';
```

If your Tailwind import uses `prefix(tw)`, write utilities as `tw:bg-fui-surface` and `tw:rounded-fui-full`. Keep `data-fui` unchanged. Apply any global theme resets before importing Forma to keep its utility names available.

Tailwind Preflight resets some unstyled descendants. To keep the browser defaults used in the catalog, replace the Tailwind import with these two lines.

```css
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/utilities.css' layer(utilities);
```

For only the theme, fonts and utilities, import `@forma-ui/tailwind/theme.css` instead. For utility definitions alone, use `@forma-ui/tailwind/tokens.css` with existing Forma variables. The [theme definitions](tokens.css) point at the nearest Forma look, density and color mode. The `fui-busy:`, `fui-expanded:` and `fui-disabled:` variants follow accessible component states.

## Advanced manual setup

To generate a separate Tailwind input from specific directories, use the manual scanner. Start with the full CSS entry above and run this before each build and whenever component usage changes.

```sh
bun run fui --out src/forma.css src
```

Replace `@import '@forma-ui/tailwind';` with `@import './forma.css';` in `src/site.css`. Keep the layer declaration and Tailwind import. The generated file is Tailwind source. Exclude it from source control.

Pass files or directories as additional arguments. The scanner reads complete `data-fui` names and named or namespace imports from Forma. Shared rules, child components, states, accessibility and motion styles stay available. Supply names coming from a CMS, server or runtime expression explicitly.

```sh
bun run fui --out src/forma.css --include dialog,toast src templates
```

### Manual asset directory for the Tailwind CLI

To put the assets under `/forma-assets/` on a site served from `public/`, use the generated import above and run both commands from your project. Keep the copied licenses with the assets. Add `--all` for the whole library.

```sh
bun run fui --out src/forma.css --public-dir public src
bunx @tailwindcss/cli@4 -i src/site.css -o public/site.css --minify
```

The public directory option assumes the site is served from the domain root. With a bundler, omit it and let the bundler fingerprint the files. A separate script bundler or the standalone distribution supplies the JavaScript for interactive HTML.
