# Forma UI

A component library for plain HTML and React. The site, the docs and the showcase exist to show it at its best.

## Always use our own components

This is the first rule, and it has no exceptions.

- Everything on the site, in the docs, in the examples and in the showcase is built with Forma UI's own components. That goes for the site's own header, search, menus and settings too.
- Never show a control that the browser or the system draws: no plain `<select>`, `<input>`, `<button>`, `<dialog>`, date picker, tooltip (`title`) or scrollbar. If a visitor sees a system menu, it is a bug.
- A short list of choices is a `Dropdown` with radio rows or a `Segmented`. Both look the same in every browser. A plain `Select` still opens the system's own list on touch screens and in browsers without `appearance: base-select`, so do not use it for the site's own controls.
- If a component is missing, or not good enough, fix it in the library first and use it from there. Do not build a second version for one page.
- CSS for a page is for its layout. Colors, sizes, radius and type come from the `--fui-` variables.

## Look

- Premium, calm and airy: small controls with much room around them, hairlines that are barely seen, one soft shadow, no boxes inside boxes.
- No illustrations or drawings. Type, space and working components carry a page.
- Color is for the main action, what is selected and what has a meaning.
- Light, dark, RTL, forced colors, reduced motion, touch (44 px) and no JavaScript all have to work.

## Work

- Everything public carries our own name, so nothing mixes with another library: the attribute is `data-fui`, events are `fui:…`, variables `--fui-…`. Private variables start with `--_`.
- Before a control is written, check what the browser already does (Modern Web Guidance), and build on the native element.
- Look at every change in light and dark, on a wide screen and on a phone, before it is called done.
- Run the checks (`npm run check:catalog`, `check:playgrounds`, `check:a11y`, `check:behaviors`, `check:control`, `check:theme`, `check:advanced-forms`, `check:packages`) before a commit. Commit on `main`.
