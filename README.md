<p align="center">
  <a href="https://xcrap.github.io/forma-ui/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="catalog/brand/sign-dark.svg">
      <img src="catalog/brand/sign-light.svg" width="72" height="72" alt="Forma UI website">
    </picture>
  </a>
</p>

https://github.com/user-attachments/assets/27e2da2e-6de9-4aba-8cd1-12575dd4d079

**Early version.** While the number starts with 0, the HTML markup, `data-*` attributes, CSS variables and React APIs may still change. The [changelog](CHANGELOG.md) says what to do then.

Forma UI provides **91 component families and two admin patterns** for Tailwind CSS, standalone HTML and React 19. All three share semantic markup, CSS custom properties and browser behaviors. The catalog contains **520 examples**, each with working HTML, Tailwind markup and a typed React equivalent. The catalog opens on Tailwind and remembers your choice. The playground on each page lets you configure the component and copy the resulting Tailwind, HTML or React source. Named examples below it have individual links, previews and source.

## Use Forma in a project

Everything is in one package, `formafui`.

**Tailwind CSS 4.** One command adds the package and writes one line into the stylesheet that imports Tailwind.

```sh
bunx formafui init
```

```css
@import 'tailwindcss';
@import 'formafui';
```

**React 19.** Run `bun add formafui`. With Tailwind, write the two lines above. Without it, import `formafui/styles.css` once where your app starts.

```tsx
import { Button } from 'formafui/react';

<Button>Save</Button>;
```

Components inherit your page’s font. To match the catalog, [use Waka Sans](#choose-a-font). For a new page with Tailwind, give the body the classes `bg-fui-bg font-fui text-fui-base text-fui-text leading-normal`. Without Tailwind, use the rule for the body below.

**Plain HTML.** Paste this into the head of the page. There is nothing to install. Forma leaves the page itself alone, and the rule for the body gives it the type and the colors of the theme.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/formafui@0.7.1/forma/styles/index.css" />
<style>
  body {
    background: var(--fui-bg);
    color: var(--fui-text);
    font: var(--fui-type-base) / 1.5 var(--fui-font, system-ui, sans-serif);
  }
</style>
<script type="module">
  import { enhance } from 'https://cdn.jsdelivr.net/npm/formafui@0.7.1/forma/src/index.js';
  enhance();
</script>
```

Then write native HTML and say what it is with `data-fui`:

```html
<button type="button" data-fui="button">Save</button>
```

For a smaller download without a build step, open [Installation](https://xcrap.github.io/forma-ui/guides/installation/#html) and choose **Choose components**. Select the components on your page and download the ZIP. Keep `forma-assets` beside `forma.min.css`. The archive includes `forma.min.js` only when your selection needs it.

For a complete example, try [Promptdeck](https://xcrap.github.io/forma-ui/examples/react/promptdeck/). This [React showcase](examples/react/promptdeck/) starts with sample prompts, photos and videos. Organize prompts with the sidebar, reorder attachments and choose a cover. Edits stay in your browser. Choose **Reset demo** in Settings to restore the samples.

## The fui command

`fui` finds components and examples, checks your templates and builds **one stylesheet and one script** from the components they use. Install it once for every project on your computer:

```sh
bunx formafui install
```

In a project that has `formafui`, `bunx fui` works without this step. To build the command from source, run `bun install` and `bun run install:cli` in this folder with Bun, Node.js 22.18 or later and Rust 1.88 or later. Both ways put it in a folder such as `~/.local/bin`, which has to be on your `PATH`.

### Build the files for a page

**With Tailwind**, when you want the styles and scripts of Forma in files of their own. Point it at your existing stylesheet. Explicit `@source` paths define the scope of this bundle. With just `@import 'tailwindcss';`, Forma scans the directory where you run the command, without what `.gitignore` leaves out and without the `dist`, `build`, `coverage`, `vendor` and `target` folders at its top. A folder that you name with `@source` or `-i` is read in full, apart from hidden folders and `node_modules`. All text files count as templates, in any language. Keep your usual Tailwind command for the rest of your CSS.

```sh
fui build -i ./sources/styles.css -o ./public/
```

For example, this `sources/styles.css` limits scanning to your PHP templates. Paths are relative to the stylesheet.

```css
@import 'tailwindcss' source(none);
@source '../templates/**/*.php';
```

**Plain HTML**. You can pass a template pattern directly. Keep the quotes so Forma sees the whole pattern.

```sh
fui build -i "./templates/**/*.html" -o ./public/
```

Link the generated files in the page head, before your compiled Tailwind stylesheet if you use one. Deploy `forma-assets/` beside the CSS.

```html
<link rel="stylesheet" href="/forma.min.css" />
<style>
  body {
    background: var(--fui-bg);
    color: var(--fui-text);
    font: var(--fui-type-base) / 1.5 var(--fui-font, system-ui, sans-serif);
  }
</style>
<script defer src="/forma.min.js"></script>
```

Try this in a template, then rebuild. The script starts automatically. If you only use static components, you can leave out the script.

```html
<button type="button" data-fui="button" data-dialog-open="review">Review article</button>
<dialog id="review" data-fui="dialog" aria-labelledby="review-title">
  <h2 id="review-title">Article review</h2>
  <button type="button" data-fui="button" data-dialog-close>Done</button>
</dialog>
```

The generated script handles markup such as `data-dialog-open` and `data-toast-target` automatically. Examples with explicit JavaScript imports use the ready-made files for `/forma/src/…` or a bundler for `formafui`. The generated script has no module exports. Use only one initializer per page.

Forma selects components per build. Use a separate input and output folder for each site, section or page that needs a different bundle. Write component names in full. Forma finds both in `open ? 'card' : 'table'`, and warns with the file and the line when it finds none. If your CMS chooses them at runtime, append `--include dialog,toast` with the names you need.

### Automate builds with Bun

Add the command to your existing build and run it with `--watch` alongside your development server. For a project where Forma is the only build step, these scripts in `package.json` are enough for `bun run dev` and `bun run build`.

```json
{
  "scripts": {
    "dev": "fui build -i ./sources/styles.css -o ./public/ --watch",
    "build": "fui build -i ./sources/styles.css -o ./public/"
  }
}
```

To keep a site and admin separate, give each stylesheet its own `@source` paths and each command its own destination.

```sh
fui build -i ./sources/styles.css -o ./public/
fui build -i ./sources-admin/styles.css -o ./public/admin/
```

## Offline examples and coding agents

The `fui` command has the same examples, guides and API reference as the site. Search by intent, or by the name of an attribute, event, React prop or style variable. Then request one example in the format you use.

```sh
fui search "confirm delete"
fui search data-format
fui search --fui-gallery-gap
fui docs alert-dialog --format html
fui docs dialog --example closes-after-saving --format react
fui docs tabs --format tailwind --code
fui docs uploads
```

Choose `html` (the default), `tailwind` or `react`. `--code` prints only the selected source. A guide such as `uploads` or `server-html` is one text, and `fui docs guides` lists them all. For extra layout CSS and setup instructions use the normal output or `--json`. Use `fui info --json` to see the catalog build ID and the installed Forma package versions. Use the CLI and packages from the same release. Every version has its own number and the CLI reports mismatches.

### Connect an MCP client

Use the `fui` executable installed above as the command and `mcp` as its only argument. In clients that use a JSON configuration, add this server.

```json
{
  "mcpServers": {
    "forma": { "command": "fui", "args": ["mcp"] }
  }
}
```

With a project install, you can also point the client at the local `node_modules/.bin/fui` executable. The server communicates over standard input and output. It reads the bundled catalog offline and never reads or writes your project files.

1. `forma_info` reports the bundled version and catalog build ID.
2. `forma_search` takes a `query` such as `confirm delete`.
3. `forma_docs` takes an `id` from search, an optional `format` of `html`, `react` or `tailwind`, and an optional `example` slug.

### Check a build without writing files

```sh
fui check -i ./sources/styles.css --json
fui check -i "./templates/**/*.html"
fui check -i ./sources/styles.css --why dialog
```

Pass the same `-i` and `--include` arguments you use for `fui build`. The report lists the selected components, JavaScript behaviors, generated file sizes, the warnings of the build and other diagnostics with file names, line numbers and suggestions. It reads source text without running templates. No output directory is needed.

Add `--why dialog` to see which files and lines bring Dialog into your CSS or JavaScript. For example, importing `AlertDialog` in React brings in the styles of Dialog through `alert-dialog -> dialog`. React supplies the behavior itself. Without `-i`, `fui check --why dialog` scans templates in the current directory. With `--json`, see `why.reasons` for the sources and dependency paths. A known component that is absent has an empty list.

An unknown literal such as `data-fui="dailog"` is an error. A missing target in a complete static page is an error too. A fragment might get its dialog from another template, and a script of yours can add it, so the same missing target there is a warning. An id that a file has twice only counts when no condition, loop or function stands in between. A dynamic CMS name needs the real possibilities in `--include`. An icon that does not exist, such as `data-icon="trash"`, is a warning with the nearest names. Drawings of your own stay without one: `data-icon="custom"`, an `svg` inside, or a name that has a rule in the stylesheet that you check. Use the project's TypeScript checks for React props and test runtime behavior in the browser.

For scripts, `check` returns `0` for success including warnings, `1` for validation errors and `2` for an invalid invocation or unreadable input. Use `--json` to receive one JSON object on standard output. Check `schemaVersion` before using its fields.

### Optional skill

The lookup commands work on their own. Run `fui skill` to read the [Forma UI skill](skills/forma-ui/SKILL.md). To add it to a project, run one command in the project root.

```sh
fui skill install
```

This creates `.agents/skills/forma-ui/SKILL.md`. For Claude Code, use `fui skill install --claude` to write `.claude/skills/forma-ui/SKILL.md` instead. Installation leaves edited skills and project instructions alone.

For a client without shell access, the docs site has the [Markdown index](https://xcrap.github.io/forma-ui/llms.txt) and the [complete catalog](https://xcrap.github.io/forma-ui/forma-ui-catalog.json).

## More on the package

The files of the head above are also in the package, for your own server. Copy `node_modules/formafui/forma` to your public folder and keep its files together.

### Tailwind

`@import 'formafui';` is the same line for the Tailwind CLI and for Vite. It brings the components, the theme and utilities such as `text-fui-muted`. Forma comes after the reset of Tailwind and before your utilities, so a class on a component wins. Where Tailwind runs through PostCSS, as in Next.js, import `formafui/full.css` in its place. You need Tailwind CSS 4.3.0 or later in the 4.x series.

If the page links the files of `fui build`, import only the utilities, with `formafui/tokens.css`.

The Tailwind CLI keeps only the components you use. Watch mode and Vite include every component, so new templates work immediately. A regular build reads the same `@source` paths as Tailwind, keeps the styles for the components it finds and prints how many components and files that were. Forma copies icons to `forma-assets/` beside the output CSS. Deploy them together.

If PHP or a CMS fills in a component name at runtime, the build tells you the file and the line. Keep those styles by adding `@source inline("fui-dialog fui-toast");` to the same stylesheet. Replace the example names with your own.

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
import { enhanceWith, dialogBehaviors } from 'formafui/behaviors';

enhanceWith(dialogBehaviors);
```

For multiple components, import each behavior list and combine them in one call. For example, add `dropdownBehaviors` to the same import and use `enhanceWith([...dialogBehaviors, ...dropdownBehaviors]);`. React components attach their own behavior and accept `className`.

The [package README](packages/README.md) lists every import.

### How the styles are built

The [component sources](packages/core/tailwind) combine Tailwind utilities with native selectors, interaction states and accessibility rules. [Theme utilities](packages/tailwind/tokens.css) read the same local `--fui-*` variables as the components. The catalog and showcase use the Tailwind Vite plugin. `bun run build:styles` compiles those component sources into ordinary CSS at the existing paths in `packages/core/styles/`. Edit the sources, never the generated files. The [changelog](CHANGELOG.md) covers migration and the [release checklist](RELEASE.md) covers publication and versioning.

## Run the catalog

Use Bun and Node.js 22.18 or later.

```sh
bun install
bun run dev
```

Open the local URL printed in your terminal.

When copying examples, replace links under `/examples/html/` with your own destinations. The demo photos are separate from the packages. Use your own images or copy [the photos](examples/html/art) to `public/examples/html/art/`.

The **Showcase** page in the catalog opens four finished products made with plain HTML and the core package:

| Product                                     | What it shows                                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [Tidewheel](examples/html/admin/index.html) | The admin of a pottery shop: orders, products, customers, promotions and settings                |
| [Norte](examples/html/norte/index.html)     | A planning tool for a team, with a list, a board, a roadmap, an inbox and a key for every action |
| [Saldo](examples/html/saldo/index.html)     | A bank account, with payments, cards, goals and money to send                                    |
| [Turno](examples/html/turno/index.html)     | A shift planner for cafés, with a working week, prices, changes and sign-up                      |

```sh
bun run build
bun run preview
```

The build produces a static catalog in `dist/`, with the ready-made files for HTML pages in `dist/forma/`.

Every page of the catalog is a file of its own, such as `dist/components/button/index.html`, with its title, its description and a plain version for browsers without JavaScript. Any static host can serve them. Give the build the address of the site to add what search engines and link previews ask for: canonical addresses, a full address for the preview image, `sitemap.xml` and `robots.txt`. A site below the root of a domain needs it too, because all of its links start there.

```sh
SITE_URL=https://example.com bun run build
```

[The site](https://xcrap.github.io/forma-ui/) itself is on GitHub Pages. [website.yml](.github/workflows/website.yml) puts every version of `main` there that has passed all checks.

## Start with plain HTML

For a site without a build step, use the lines above or put the files on your own server. To build them yourself, run these commands in this folder.

```sh
bun install
bun run build:forma
cp -R dist/forma /path/to/site/public/
```

A page names two files, `forma/src/index.js` and `forma/styles/index.css`. Keep the rest of the folder beside them for the code of the components, icons and optional fonts. Both addresses can have a version, such as `index.js?v=2`. The build also prints a `modulepreload` line. In the head of the page it saves one round trip.

Serve the page over HTTP. Load the stylesheet once, then call `enhance()` to attach interactive behaviors. Buttons, fields, checkboxes and other native controls can use the stylesheet alone. The page itself stays as it is, so give its body the type and the colors too.

```html
<link rel="stylesheet" href="/forma/styles/index.css" />
<style>
  body {
    background: var(--fui-bg);
    color: var(--fui-text);
    font: var(--fui-type-base) / 1.5 var(--fui-font, system-ui, sans-serif);
  }
</style>

<button type="button" data-fui="button" data-dialog-open="review">Review article</button>

<dialog id="review" data-fui="dialog" aria-labelledby="review-title">
  <h2 id="review-title">Review article</h2>
  <p>Your draft is ready for review.</p>
  <button type="button" data-fui="button" data-dialog-close>Done</button>
</dialog>

<script type="module">
  import { enhance } from '/forma/src/index.js';
  enhance();
</script>
```

For smaller files, use [`fui build`](#the-fui-command).

Add `data-fui="page"` to the `html` element to start with a system font and give your theme to selected text, scrollbars, the caret, list markers, focus rings and native controls.

If the files are on another host than the page, such as a CDN, that host has to send `Access-Control-Allow-Origin` with them. Without it the script does not start, and ticks, arrows and icons are missing. A page opened from `file://` has the same problem.

Forma works with the Content-Security-Policy `default-src 'self'`, if your own script and style are in files and not in the page. File upload shows its pictures with `img-src 'self' blob:`. With Trusted Types, the text editor needs two policies, `trusted-types forma-editor ProseMirrorClipboard`. The second one is for pasting.

Pass a `Document`, `Element` or `ShadowRoot` to scope enhancement. The returned function releases that caller's listeners and observers. The enhancer also mounts components inserted into the scope later. A component that cannot start is reported as an error and stays plain HTML, and the others still mount. Bundled JavaScript projects can import `enhance` from `formafui` and `formafui/styles.css` from their application entry.

The code of the calendar, date and time pickers, color picker, file upload, tags input, chart, heatmap, hold button, kanban, knob, dial, swipe list, timer, carousel, gallery, tree, rolling number, work steps, card stack, contents rail, ruler, wheel, live activity, signature, week planner and command palette comes with the first of them on a page. While the page loads, one in a closed dialog or a hidden part comes last, so the first picture does not wait for it. If your own script needs them, wait until everything has started. `whenReady(element)` waits for a part of the page, without what is still closed or hidden in it:

```js
import { enhance, whenReady } from '/forma/src/index.js';

enhance();
await whenReady();
```

For HTML that you add later, `prepare()` fetches that code first. The components are then complete the moment they appear:

```js
import { prepare } from '/forma/src/index.js';

const { content } = document.querySelector('#report');
await prepare(content);
document.querySelector('main').append(content.cloneNode(true));
```

A bundled project can load only what it uses, with one list per component. These start at once:

```js
import { enhanceWith, dialogBehaviors, tabsBehaviors } from 'formafui/behaviors';

enhanceWith([...dialogBehaviors, ...tabsBehaviors]);
```

Without a bundler, `forma/src` has the file of each component as well, such as `dialog.js`. Use them in place of `index.js`, not together with it.

Dialogs, dropdowns, popovers, context menus and command palettes dispatch `fui:open-change` when they open or close, and `fui:before-open-change` first, which a listener can cancel. Both carry the state in `event.detail.open` and what caused it in `event.detail.reason`, such as `escape` or `outside`. The browser closes a `popover="auto"` panel on a click outside without asking, so that only sends `fui:open-change`. Use `popover="manual"` to refuse it too, as the React components do when you pass `open`. Open them from a script with the browser's own `showModal()` or `showPopover()`.

Events that start with `fui:before-` ask first. A few others do so too and have no second event: `fui:day-select`, `fui:dismiss`, `fui:file-remove`, `fui:kanban-move`, `fui:panel-change`, `fui:sidebar-change`, `fui:sidebar-sheet`, `fui:swatch-add`, `fui:tab-close`, `fui:table-expand`, `fui:table-sort`, `fui:tree-expand` and `fui:tree-select`. When one of them arrives, the page still shows the old state, and `preventDefault()` keeps it. `fui:sort` of a gallery comes when the item is in its new place, and `preventDefault()` puts it back.

Put a control inside `data-fui="field"` and its problems show under it, in place of the browser's bubble. The rules stay the native ones, such as `required`, `type`, `pattern` and `setCustomValidity()`. Write your own words next to them:

```html
<div data-fui="field">
  <label for="email">Email</label>
  <input
    id="email"
    type="email"
    required
    data-fui="input"
    data-error-required="Enter an email address."
    data-error-type="Enter the full address, like ana@example.com."
  />
</div>
```

`reportProblems(form)`, `showProblem(control, { message })` and `clearProblem(control)` do the same from a script, for an answer from your server for example. In React, pass `messages` to `Field`.

Add `data-tips` to a toolbar, or `tips` to `Cluster` in React, to show the `aria-label` and the shortcut of each icon button as a hint.

The rich text editor loads its bundled ProseMirror engine through a dynamic import when an editor is enhanced. Other component pages can use the same core entry without downloading the editor engine. The distribution includes the engine and its third-party notices alongside the [editor module](packages/core/src/rich/editor.js).

## Add the React components

Run `bun add formafui`, as shown above. The example below is for a project without Tailwind. With Tailwind, leave out its first line, because your stylesheet has the styles already.

Import the shared CSS once, and give the body its type and colors as in the HTML above. Interactive wrappers attach their own behaviors and load only those. Forma markup that you write by hand inside a React tree needs its own `enhance()` call.

```tsx
import 'formafui/styles.css';
import { Dialog, DialogClose } from 'formafui/react';

export function ArticleReview() {
  return (
    <Dialog trigger="Review article" title="Review article">
      <p>Your draft is ready for review.</p>
      <DialogClose>Done</DialogClose>
    </Dialog>
  );
}
```

Dialog, AlertDialog, Dropdown, Popover, ContextMenu and CommandPalette also open from your own state, with or without their button:

```tsx
<Dialog open={open} onOpenChange={setOpen} title="Review article">
  <p>Your draft is ready for review.</p>
</Dialog>
```

`FormField` connects a label, a hint and an error to the control inside it:

```tsx
<FormField label="Photo credit" hint="Shown below the photograph." error={errors.credit} required>
  <Input name="credit" />
</FormField>
```

A click outside a dialog closes it. Set `dismissible={false}` when a stray click could lose someone's input. In plain HTML, add `closedby="any"` to a `<dialog>` to close it from outside.

The root entry exports all public components and types. These family entry points are also available.

| React import                    | Examples                                                                                        |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| `formafui/react/primitives`     | Button, CheckboxGroup, Input, Table                                                             |
| `formafui/react/interactions`   | Accordion, Dialog, Dropdown, Tabs, ToastRegion                                                  |
| `formafui/react/essentials`     | Brand, HoldButton, Icon, Knob, Navbar, Pagination, RadioGroup, Ruler, Slider, Toggle, SwipeList |
| `formafui/react/advanced-forms` | Autocomplete, DatePicker, FileUpload, PhoneInput, Pillbox, SelectMenu, Wheel, Signature         |
| `formafui/react/rich`           | Carousel, Chart, CommandPalette, Editor, Gallery, Kanban, WorkSteps, WeekPlanner                |
| `formafui/react/workspace`      | Sidebar, Tree, Resizable, Stepper, ContentsRail                                                 |
| `formafui/react/inputs`         | Segmented, NumberInput, PasswordInput, Rating, ButtonGroup                                      |
| `formafui/react/insights`       | Stat, RollingNumber, Meter, Dial, Timer, Heatmap, DescriptionList, LiveActivity                 |
| `formafui/react/surfaces`       | AlertDialog, HoverCard, Banner, CardStack, EmptyState, Compare, Kbd                             |
| `formafui/react/composition`    | Stack, Cluster, CardHeader, CardBody, CardFooter                                                |
| `formafui/react/admin`          | ActionBar, FilterBar, MoreFilters, FilePicker                                                   |

## Filters, saved views and actions

See [the working article list](https://xcrap.github.io/forma-ui/examples/html/cms/) and [its source](https://github.com/xcrap/forma-ui/tree/main/examples/html/cms). The following helpers are separate imports. Your app owns the data and decides when to fetch or save it.

```js
import { createList } from 'formafui/list';

const list = createList({
  filters: ['q', 'status'],
  sort: ['title', 'reads'],
  pageSizes: [10, 25, 50],
  storage: localStorage,
  key: 'article-views',
});
const stop = list.connect();
list.setFilters({ status: 'Draft' });
list.setSort('-reads');
list.saveView('Drafts');
const link = list.href();
```

Use `list.params` for the first render and `list.subscribe(render)` for later ones. Keep both the unsubscribe function and `stop` for cleanup. In React, call `useList(options)` from `formafui/react` and connect it with `useEffect(() => list.connect(), [list])`.

- Views live in memory if you omit storage and key. Saving under the same name updates a view. Call `applyView`, `renameView` or `deleteView` with its name. Saved views and links exclude `q`, `query` and `search` by default. To share search terms, set `viewFilters` to the complete list of fields to share.
- Call `list.selectPage(visibleIds, checkedIds)` on each selection. After `list.selectAll()`, `list.selection.ids` holds the exceptions. For a server action, send the filters and selection together and recheck permissions on the server.
- Give movable table headers a `data-key`. Pass a Forma Popover surface to `createColumns(table, { panel, storageKey: 'articles' })` from `formafui/columns`. Call `destroy()` on the result when leaving. In React, use `useColumns` and `ColumnManager` from `formafui/react`, rendering headers and cells in `columns.visible` order.
- After an action succeeds, import `notifyUndo` from `formafui/undo` and call `notifyUndo('Archived', { undo: restoreArticles })`. Only the Undo button calls your function. Return a promise to show progress and reject it if the restore fails.
- While an assistant writes, import `pour` from `formafui/pour` and call `pour(answer, stream)` with the answer of Work steps and a `ReadableStream`, an async iterable or an array of text and elements. Text is never read as HTML. It resolves to `done` or `stopped`. In React, pass the stream to `answer` of `WorkSteps`.

## Browsers and frameworks

Forma works in Chrome and Edge 123, Firefox 125, Safari 17.5 and all later ones. The React package needs React 19 and brings its types.

In the Next.js App Router, import the stylesheet in `app/layout.tsx`. Forma marks its interactive components with `'use client'`. When a Server Component directly imports a copied example that uses state, event handlers or browser APIs, put [`'use client'`](https://nextjs.org/docs/app/api-reference/directives/use-client) before the example’s imports. The package check covers server rendering and hydration. It does not run Next.js.

The catalog uses Tailwind without Preflight to keep native defaults on unstyled descendants. To match it with a bundler and the full CSS import, use this entry.

```css
@layer theme, base, fui.tokens, fui.looks, fui.components, components, utilities;
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/utilities.css' layer(utilities);
@import 'formafui';
```

Any other reset goes in a layer before Forma's, because CSS outside a layer overrides all of it.

## Catalog

| Area         | Component families                                                                                                                                                                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Actions      | Action bar, Button, Button group, Command palette, Context menu, Dropdown, Hold button, Toggle                                                                                                                                                                                                                                 |
| Feedback     | Alert dialog, Badge, Banner, Callout, Dialog, Empty state, Live activity, Progress, Skeleton, Timer, Toast, Tooltip, Work steps                                                                                                                                                                                                |
| Forms        | Autocomplete, Calendar, Checkbox, Color picker, Composer, Date picker, Datetime picker, Field, File upload, Input, Knob, Number input, OTP input, Password input, Phone input, Pillbox, Radio, Rating, Rich text editor, Ruler, Segmented control, Select, Signature, Slider, Switch, Tags input, Textarea, Time picker, Wheel |
| Navigation   | Brand, Breadcrumbs, Carousel, Contents rail, Link, Navbar, Pagination, Sidebar, Stepper, Tabs                                                                                                                                                                                                                                  |
| Data display | Avatar, Chart, Description list, Dial, Flag, Gallery, Heatmap, Hover card, Icon, Image compare, Item, Kanban, Keyboard key, Meter, Profile, Rolling number, Stat, Swipe list, Table, Timeline, Tree, Week planner                                                                                                              |
| Layout       | Accordion, Card, Card stack, Heading, Page header, Popover, Resizable, Separator, Text                                                                                                                                                                                                                                         |

**Stack and cluster** are two plain elements that keep the space between components, one under the other or side by side. The catalog explains them among its guides, and does not count them as components.

**Admin patterns.** Filter bar submits named controls as a GET form. File picker presents the selected filenames and sizes before submission. Connect them to your search and upload endpoints. The shop admin in [examples/html/admin](examples/html/admin) uses both with data kept in the browser.

**Dates.** The fields for dates and times are native ones, so the system of the visitor decides how they look: 30/08/2026 or 08/30/2026. With `data-format="iso"` a date picker, datetime picker, time picker or calendar shows and reads `2026-08-30`, `2026-08-30 17:15` and 24 hours for everybody. Set it on the `html` element for the whole page, or with `<Words dateFormat="iso">` in React. The form sends the same values as before. `data-typed` on a date picker with two fields shows one text in their place, which understands "3 jun - 10 jul" and "last 7 days".

## Customize the theme

There are four looks. Graphite is the default and needs nothing. For Mist, Linen or Dusk, load its file after the main stylesheet and name it on the document or on a part of the page. The file is `styles/themes/linen.css` in the `forma` folder and on the CDN, and `formafui/styles/themes/linen.css` in a stylesheet with Tailwind or in a script with a bundler. `fui build` does not add it, so link it as well:

```html
<html data-look="linen" data-density="comfortable">
  <head>
    <link rel="stylesheet" href="/forma/styles/themes/linen.css" />
  </head>
</html>
```

`data-density` is `compact` for tighter controls or `comfortable` for more room around them. In React, `<Theme look="linen" density="compact">` does the same for what it holds, and `loadLook('linen')` in `formafui/theme` loads the file.

Open **Themes** in the catalog to compare the looks and change color, corners, spacing and type on live pages. The **Theme** button has the most used of these on every page. Changes persist in the browser, and **Copy CSS** exports them.

Load application overrides after the core stylesheet. Set `data-theme="light"`, `data-theme="dark"` or `data-theme="system"` on the document or a subtree. `system` follows the visitor's setting while the page is open. The theme editor exports CSS for all three. In your own CSS, add `[data-theme='system']` to the light block and repeat the dark block for it inside `@media (prefers-color-scheme: dark)`. Shape and spacing tokens cascade into component groups, dialogs, table cells, fields and buttons.

```css
:root {
  --fui-radius: 0.625rem;
  --fui-space-unit: 0.3125rem;
  --fui-control-height: 2.75rem;
}

:root,
[data-theme='light'],
[data-theme='system'] {
  --fui-accent: #17674d;
  --fui-on-accent: #fff;
  --fui-accent-soft: #e3eee6;
  --fui-focus: #167350;
}

[data-theme='dark'] {
  --fui-accent: #8bcfad;
  --fui-on-accent: #123524;
  --fui-accent-soft: #293f31;
  --fui-focus: #9cddb9;
}

@media (prefers-color-scheme: dark) {
  [data-theme='system'] {
    --fui-accent: #8bcfad;
    --fui-on-accent: #123524;
    --fui-accent-soft: #293f31;
    --fui-focus: #9cddb9;
  }
}
```

`formafui/theme` keeps a visitor's choice of light, dark or system. `readAppearance()`, `saveAppearance()` and `watchAppearance()` are for the switch, and `syncTheme()`, called once, shows the choice on the page and follows it in every open tab. `isDark()` and `watchDark()` say what the page shows now, with `system` worked out. In React, `useAppearance()` returns `appearance`, `dark` and `setAppearance`.

A short script in the head shows the saved choice before the first paint. It is in the **Theming** guide, under Light and dark, with two switches to copy. The page starts with the `data-theme` it is written with, such as `system`, or light without one, and the script keeps that in `data-theme-start`. This attribute tells `syncTheme()` that the mode is the visitor's to choose. A `data-theme` without it stays as it is.

`--fui-radius` drives the small and large corner scales. `--fui-space-unit` sets the spacing scale used by padding and gaps. `--fui-control-height` sets the base height for controls and their compact and large variants. Override `--fui-motion-duration` and `--fui-ease` to tune motion. The library honors reduced-motion preferences. Theme defaults live in the `fui.tokens` layer and component styles in `fui.components`. [Token definitions](packages/core/styles/tokens.css)

`index.css` holds every component. To load less, start from `base.css` and add the files you use. `base.css` leaves out the components of `workspace.css` (Sidebar, Tree, Resizable, Stepper, Contents rail), `inputs.css` (Segmented control, Number input, Password input, Rating, Button group), `insights.css` (Stat, Rolling number, Meter, Dial, Timer, Heatmap, Description list, Live activity), `surfaces.css` (Alert dialog, Hover card, Banner, Card stack, Empty state, Image compare, Keyboard key), `action-bar.css` (Action bar) and `gallery.css` (Gallery).

```css
@import 'formafui/styles/base.css';
@import 'formafui/styles/workspace.css';
```

`fui build` preserves `:dir(rtl)` so right to left layouts follow the `dir` attribute. If you process the CSS again, target browsers that support this selector. Older targets can cause build tools to replace it with a list of languages.

For component-specific changes, target public markup such as `[data-fui='button'][data-variant='secondary']`. Sizes use `data-size`. Interactive state uses native and ARIA attributes such as `disabled`, `checked`, `open`, `aria-pressed` and `aria-selected`.

### Choose a font

Forma loads no fonts by default. Components inherit the font around them and keep their own sizes, weights and line heights. Set `--fui-font` to give them a different family. If the font lacks tabular figures, set `--fui-font-numeric` to one with digits of equal width.

The Forma UI site uses Waka Sans 1.0.7. Download the [Waka Sans web kit](https://xcrap.github.io/waka-sans/#download) and keep `WakaSans.css` beside the `fonts` folder. Link that stylesheet in your page and set `--fui-font` to `'Waka Sans', system-ui, sans-serif` on `:root`.

Forma also offers an optional stylesheet with DM Sans for text and DM Sans Figures for aligned numbers. To use DM Sans with a bundler such as Vite, add this line after the Forma import in your stylesheet.

```css
@import 'formafui/styles/typography.css';
```

In a script, use `import 'formafui/styles/typography.css';` after `import 'formafui/styles.css';`. For plain HTML, `fui build` or the Tailwind CLI, add `<link rel="stylesheet" href="/forma/styles/typography.css" />` after your stylesheet. Use the same `forma` folder or CDN address as above and keep the `fonts` folder beside `typography.css`.

If you copied the old `font` rule for the body, use `var(--fui-font, system-ui, sans-serif)` in place of `var(--fui-font)` so the rule still works when no font is set.

## Author a component or example

1. Pick semantic elements and a `data-fui` name. Put reusable styles in the [Tailwind sources](packages/core/tailwind) in `@layer fui.components`. Add any child components created by your scripts to [the scanner](packages/tailwind/detect.mjs). For an interactive component, export a list with its selector and setup function, as [these behaviors](packages/core/src/workspace/index.js) do, and return a disposer from the setup function.
2. Add a typed wrapper to the matching [React family](packages/react/src). Use the shared styles and behaviors, then export it from the family entry point.
3. Register the family and its public API. New families use a [ComponentDoc](catalog/families/types.ts) in [the family definitions](catalog/families), which the [catalog registry](catalog/registry.ts) combines. Original entries keep their API rows in [reference.ts](catalog/reference.ts).
4. Add the default pair as `catalog/snippets/<id>.html` and `catalog/snippets/<id>.tsx`. Each TSX example exports a default component and imports the public package.
5. Add each alternative as `catalog/variants/<id>/<descriptive-slug>.html` and the matching `.tsx`. The page index discovers each pair and uses the slug for a shareable link. The preview and copyable source use the same files. See [the Checkbox examples](catalog/variants/checkbox) or [the Slider examples](catalog/variants/slider).

6. Define the playground’s choices and render function in [the matching playground family](catalog/playground). Return public components or native elements. All three previews and their code samples derive from that configuration.

## Verify

Run the complete suite locally from the Forma UI workspace. Install the browsers once. The native CLI checks need stable Rust with Clippy and rustfmt. See the [release checklist](RELEASE.md) for the other prerequisites.

```sh
bunx playwright install chromium webkit
bun run check
```

This checks the library, website and native CLI, then verifies the release files for this machine. It publishes nothing. GitHub runs the same checks for every push to `main` and every pull request.

For a focused check, use `bun run check:catalog`, `check:playgrounds`, `check:a11y`, `check:behaviors`, `check:control`, `check:theme`, `check:advanced-forms`, `check:packages` or `check:public`. To test the CLI alone, run `bun run build:cli` followed by `bun run check:cli`.

The package check installs the packed workspaces in a temporary consumer and exercises types, native HTML, the ready-made files, server rendering, hydration and interaction. The catalog check runs against a production build, and goes through the pages of the site and the showcase as well. It also compares the numbers and names in this file with the ones in the catalog. The playground check compiles copied React examples and verifies that each option changes the live component. The accessibility check scans mounted HTML and React examples. The behavior check operates interactive components with pointer and keyboard in HTML and React, using [one script per area](scripts/behaviors). The control check sets every documented `--fui-` variable, on the component and on the page, and fails when one changes nothing. The theme check exercises controls, preference persistence and CSS export. The public check builds the site for an address such as `https://example.github.io/forma-ui/` and follows every link of every page there. Set `PLAYWRIGHT_CHANNEL=chrome` to use an existing Google Chrome installation. `PLAYWRIGHT_BROWSER=firefox` or `webkit` runs the catalog, accessibility, behavior and control checks in another browser.

## License

[MIT](LICENSE). Use it for anything, commercial work included, and keep the copyright notice.

The core package bundles a font, icons, flags and the editor's libraries under their own open licenses, listed in [its notices](packages/core/THIRD-PARTY-NOTICES.md). The photographs of the sky in `examples/html/art` are free to use as well, without a credit.
