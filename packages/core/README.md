# Forma UI core

The styles of Forma UI and the scripts for its plain HTML components. Forma is a pre-alpha prototype: markup, attributes and variables may still change.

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

One call starts every component on the page, and those that you add later. The code of large ones, such as charts and calendars, comes with the first of their kind. `await whenReady()` waits for it.

| Import                        | What it has                                                               |
| ----------------------------- | ------------------------------------------------------------------------- |
| `@forma-ui/core`              | `enhance`, `whenReady`, `prepare`, `notify`, `setWords` and form problems |
| `@forma-ui/core/behaviors`    | One list per component, to load only those that you use                   |
| `@forma-ui/core/theme`        | Looks, saved themes, light and dark                                       |
| `@forma-ui/core/words`        | `setWords`, and every word in English as a list to translate              |
| `@forma-ui/core/styles.css`   | All styles in one file                                                    |
| `@forma-ui/core/styles/*.css` | `base.css`, the files that go with it, and `themes/` with one per look    |

It works in Chrome and Edge 123, Firefox 125, Safari 17.5 and all later ones. For React 19 there are typed components in `@forma-ui/react`.

Under a Content-Security-Policy, scripts, styles, fonts and icons come from where you put this package. The pictures that someone is about to upload need `img-src blob:`, and with Trusted Types the text editor needs the policy `forma-editor`.

[MIT license](LICENSE). The code and fonts of others are listed in the [third-party notices](THIRD-PARTY-NOTICES.md).
