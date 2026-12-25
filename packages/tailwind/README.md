# Forma UI for Tailwind CSS

Made by [Cesar Couto](https://www.cesarcouto.com). [MIT license](LICENSE).

This pre-alpha package uses Tailwind CSS 4.3.5 or later in the 4.x series. Forma supports Chrome and Edge 123, Firefox 125, Safari 17.5 and newer. Use Node.js 22.18 or newer for the optional scanner.

## Start in a Tailwind app

Before the first public release, run `bun install` and `bun run pack:release` in the Forma UI workspace. Copy the core and Tailwind archives from `dist/release` into your app. For React 19, add the matching React archive to the `bun add` line.

Keep the archives next to your app’s `package.json` for future installs. The first command tells Bun to resolve the shared core dependency from the local archive.

```sh
bun pm pkg set overrides.@forma-ui/core=./forma-ui-core-0.1.0.tgz
bun add ./forma-ui-core-0.1.0.tgz ./forma-ui-tailwind-0.1.0.tgz
```

When switching to registry versions, remove the local override with `bun pm pkg delete overrides.@forma-ui/core`.

With a bundler such as Vite and the Tailwind plugin, start the application stylesheet with these lines. Use a single Forma entry. The layer order lets Tailwind utilities override the component defaults.

```css
@layer theme, base, fui.tokens, fui.looks, fui.components, components, utilities;
@import 'tailwindcss';
@import '@forma-ui/tailwind';
```

```html
<section class="flex flex-wrap gap-fui-2 bg-fui-surface p-fui-4">
  <button type="button" data-fui="button" class="w-full rounded-fui-full sm:w-auto">Save</button>
</section>
```

If your Tailwind import uses `prefix(tw)`, write utilities as `tw:bg-fui-surface` and `tw:rounded-fui-full`. Keep `data-fui` unchanged. Apply any global theme resets before importing Forma to keep its utility names available.

Tailwind Preflight resets some unstyled descendants. To keep the browser defaults used in the catalog, replace the Tailwind import with these two lines.

```css
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/utilities.css' layer(utilities);
```

Call `enhance()` from `@forma-ui/core` once for interactive HTML. React components attach their own behavior and accept `className`.

For only the theme, fonts and utilities, import `@forma-ui/tailwind/theme.css` instead. For utility definitions alone, use `@forma-ui/tailwind/tokens.css` with existing Forma variables. The [theme definitions](tokens.css) point at the nearest Forma look, density and color mode. The `fui-busy:`, `fui-expanded:` and `fui-disabled:` variants follow accessible component states.

## Ship only the components you use

Tailwind detects utility classes. The full import keeps every Forma component, including markup created at runtime. To select components too, run this before each build and whenever component usage changes.

```sh
bun run fui --out src/forma.css src
```

Replace `@import '@forma-ui/tailwind';` with `@import './forma.css';` in `src/site.css`. Keep the layer declaration and Tailwind import. The generated file is Tailwind source. Exclude it from source control.

Pass files or directories as additional arguments. The scanner reads literal `data-fui` attributes and named or namespace imports from Forma. Shared rules, child components, states, accessibility and motion styles stay available. Supply names coming from a CMS, server or runtime expression explicitly.

```sh
bun run fui --out src/forma.css --include dialog,toast src templates
```

## Tailwind CLI without a bundler

The CLI leaves font and icon URLs in CSS. To put the assets under `/forma-assets/` on a site served from `public/`, use the generated import above and run both commands from your project. Keep the copied licenses with the assets. Add `--all` for the whole library.

```sh
bun run fui --out src/forma.css --public-dir public src
bunx @tailwindcss/cli@4 -i src/site.css -o public/site.css --minify
```

The public directory option assumes the site is served from the domain root. With a bundler, omit it and let the bundler fingerprint the files. A separate script bundler or the standalone distribution supplies the JavaScript for interactive HTML.
