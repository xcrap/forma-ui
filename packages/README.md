# Forma UI

Components for plain HTML, Tailwind CSS 4 and React 19, with one look and one set of attributes. Made by [Cesar Couto](https://www.cesarcouto.com).

**[See the components, the guides and the showcase](https://xcrap.github.io/forma-ui/)**

While the version starts with 0, the markup, attributes, variables and React APIs may still change. The [changelog](https://github.com/xcrap/forma-ui/blob/main/CHANGELOG.md) says what to do then.

## Tailwind CSS 4

```sh
bunx formafui init
```

This adds the package and writes one line into the stylesheet that imports Tailwind:

```css
@import 'tailwindcss';
@import 'formafui';
```

It is the same line for the Tailwind CLI and for Vite. A regular build with the CLI keeps only the components that your templates use. Watch mode and Vite include all of them. Where Tailwind runs through PostCSS, as in Next.js, import `formafui/full.css` instead. You need Tailwind CSS 4.3.0 or later.

Write native HTML and say what it is with `data-fui`. Your utilities win over the styles of a component.

```html
<button type="button" data-fui="button" class="rounded-full" data-dialog-open="review">
  Review article
</button>

<dialog data-fui="dialog" id="review" aria-labelledby="title">
  <h2 id="title">Article review</h2>
  <p class="text-fui-muted">Check the byline before publishing.</p>
  <button type="button" data-fui="button" data-dialog-close>Done</button>
</dialog>
```

Forma leaves the page itself alone. These classes give it the type and the colors of the theme:

```html
<body class="bg-fui-bg font-fui text-fui-base text-fui-text leading-normal"></body>
```

For dialogs, menus and other parts that react, start the behavior once in your script:

```js
import { enhance } from 'formafui';

enhance();
```

For a smaller script, name what you use:

```js
import { enhanceWith, dialogBehaviors, tabsBehaviors } from 'formafui/behaviors';

enhanceWith([...dialogBehaviors, ...tabsBehaviors]);
```

The Tailwind CLI copies icons to `forma-assets/` beside your stylesheet. Deploy them together. If PHP or a CMS fills in a component name, the build shows you the file and the line. Name the ones it can be with `@source inline("fui-dialog fui-toast");`.

Tailwind itself says which files it reads, so `@source`, `@config`, links and `.gitignore` mean the same for the components as for your utilities. This was tried with every version from 4.3.0 to 4.3.5. Where Tailwind cannot say so, as in its standalone program, the stylesheet has every component and the build tells you why.

## React 19

```sh
bun add formafui
```

With Tailwind, use the two lines above. Without it, import the styles once where your app starts. The components attach their own behavior and work with server rendering.

```tsx
import 'formafui/styles.css';
import { Dialog, DialogClose } from 'formafui/react';

export function Review() {
  return (
    <Dialog title="Review article" trigger="Open review">
      <DialogClose>Done</DialogClose>
    </Dialog>
  );
}
```

## Plain HTML

Nothing to install. Paste this into the head of the page. The rule for the body gives the page itself the type and the colors of the theme:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/formafui@0.8.0/forma/styles/index.css" />
<style>
  body {
    background: var(--fui-bg);
    color: var(--fui-text);
    font: var(--fui-type-base) / 1.5 var(--fui-font, system-ui, sans-serif);
  }
</style>
<script type="module">
  import { enhance } from 'https://cdn.jsdelivr.net/npm/formafui@0.8.0/forma/src/index.js';
  enhance();
</script>
```

The same files are in this package, for your own server: copy `node_modules/formafui/forma` to your public folder.

## Choose a font

Components inherit the font around them. Forma loads no fonts by default. Set `--fui-font` to choose another family and `--fui-font-numeric` if you need a separate font for numbers.

The Forma UI site uses Waka Sans 1.0.7. Download the [Waka Sans web kit](https://xcrap.github.io/waka-sans/#download) and keep `WakaSans.css` beside the `fonts` folder. Link that stylesheet in your page and set `--fui-font` to `'Waka Sans', system-ui, sans-serif` on `:root`.

Forma also offers an optional stylesheet with DM Sans for text and DM Sans Figures for aligned numbers. To use DM Sans, add `import 'formafui/styles/typography.css';` after the main styles in your app or `@import 'formafui/styles/typography.css';` in CSS with a bundler such as Vite.

With plain HTML, the Tailwind CLI or `fui build`, link `/forma/styles/typography.css` after your stylesheet. You can also use the CDN address above with `typography.css` in place of `index.css` for this second link.

## The fui command

`fui` finds components and examples, checks your templates, and builds one stylesheet and one script with only what they use. Install it once for every project on your computer:

```sh
bunx formafui install
```

```sh
fui docs dialog
fui search "confirm delete"
fui check -i "./templates/**/*.html"
fui check -i "./templates/**/*.html" --why dialog
fui build -i "./templates/**/*.html" -o ./public/
```

With an MCP client, use `fui` as the command and `mcp` as its only argument. It serves the bundled version, search results and examples offline through `forma_info`, `forma_search` and `forma_docs`.

In a project that has this package, `bunx fui` works without the install.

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

## Imports

| Import                                    | What it has                                                                      |
| ----------------------------------------- | -------------------------------------------------------------------------------- |
| `formafui` in a stylesheet                | Components, theme and utilities for Tailwind                                     |
| `formafui/full.css`                       | The same with every component, for PostCSS                                       |
| `formafui/theme.css`                      | Theme and utilities, without components                                          |
| `formafui/tokens.css`                     | Only the utilities, for a page that links the files of `fui build`               |
| `formafui/styles.css`                     | Plain CSS for all components, without Tailwind                                   |
| `formafui/styles/typography.css`          | Optional DM Sans and DM Sans Figures                                             |
| `formafui/styles/*.css`                   | `base.css`, optional component groups and single looks in `themes/`              |
| `formafui` in a script                    | `enhance`, notifications, translations and form validation                       |
| `formafui/behaviors`                      | `enhanceWith` and one list for each component                                    |
| `formafui/react`                          | React components with their types. Also by family, such as `formafui/react/rich` |
| `formafui/theme`, `formafui/words`        | Looks, saved themes and color modes. The English words to translate              |
| `formafui/toast`, `/copy`, `/file-picker` | `notify`, `copyText` and `enhanceFilePicker`                                     |

It works in Chrome and Edge 123, Firefox 125, Safari 17.5 and all later ones.

[MIT license](LICENSE). See the [third-party notices](core/THIRD-PARTY-NOTICES.md) for bundled code, icons and fonts.
