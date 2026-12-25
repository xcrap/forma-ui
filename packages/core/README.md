# Forma UI core

Forma UI adds styles and behavior to native HTML elements marked with `data-fui`. The markup, attributes and variables may change before the first alpha release.

## Offline reference

Run `fui docs alert-dialog --format html` with the [native CLI](https://github.com/xcrap/forma-ui#install-the-cli-once). Use `fui search "confirm delete"` to find an example or `fui check -i ./src` to inspect a source directory. See the [coding agent guide](https://github.com/xcrap/forma-ui#offline-examples-and-coding-agents) for JSON output and the optional skill. The [release downloads](https://github.com/xcrap/forma-ui/releases) include the complete Markdown reference in the docs ZIP.

## Install from a local build

Run `bun install` and `bun run pack:release` in the Forma UI workspace. Copy the core archive from `dist/release/` into your application directory and install it there.

```sh
bun add ./forma-ui-core-0.1.0-preview.5.tgz
```

## Open a dialog

In an application with a bundler, load the standalone stylesheet and call `enhance()` once in your browser entry. If you use `@forma-ui/tailwind`, omit the standalone stylesheet and follow the Tailwind package instructions.

```js
import '@forma-ui/core/styles.css';
import { enhance } from '@forma-ui/core';

enhance();
```

```html
<button type="button" data-fui="button" data-dialog-open="review">Review article</button>

<dialog id="review" data-fui="dialog" aria-labelledby="title">
  <h2 id="title">Review article</h2>
  <button type="button" data-fui="button" data-dialog-close>Done</button>
</dialog>
```

`enhance()` also watches for components you add later. Pass an element or a shadow root to limit its scope. Call the returned function to release its listeners and observers. Charts and calendars load their code on demand. Import `whenReady` from `@forma-ui/core` and call `await whenReady()` before interacting with them from a script.

## Imports

| Import                        | What it has                                                             |
| ----------------------------- | ----------------------------------------------------------------------- |
| `@forma-ui/core`              | Component setup, notifications, translations and form validation        |
| `@forma-ui/core/behaviors`    | `enhanceWith` and individual component behaviors                        |
| `@forma-ui/core/theme`        | Looks, saved themes and color modes                                     |
| `@forma-ui/core/words`        | `setWords` and the English strings to translate                         |
| `@forma-ui/core/toast`        | `notify`                                                                |
| `@forma-ui/core/copy`         | `copyText`                                                              |
| `@forma-ui/core/file-picker`  | `enhanceFilePicker`                                                     |
| `@forma-ui/core/styles.css`   | Standalone stylesheet for all components                                |
| `@forma-ui/core/styles/*.css` | `base.css`, optional component groups and individual looks in `themes/` |

It works in Chrome and Edge 123, Firefox 125, Safari 17.5 and all later ones. For React 19 there are typed components in `@forma-ui/react`.

Under a Content-Security-Policy, scripts, styles, fonts and icons come from where you put this package. The pictures that someone is about to upload need `img-src blob:`, and with Trusted Types the text editor needs the policy `forma-editor`.

Made by [Cesar Couto](https://www.cesarcouto.com). [MIT license](LICENSE). See the [third-party notices](THIRD-PARTY-NOTICES.md) for bundled code, icons and fonts.
