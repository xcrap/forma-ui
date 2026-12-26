---
name: forma-ui
description: Build, adapt and debug Forma UI components in HTML, server templates, Tailwind or React projects using data-fui, the formafui package or the fui command. Find examples matching the installed release and validate the affected templates.
---

# Forma UI

## Find the project's approach

Inspect nearby templates, imports and build scripts. Preserve the existing setup and keep separate bundles separate. Check `fui info --json` for the CLI build and installed package versions. If versions differ, verify the API against the project's own declarations. If the CLI is absent, use the matching release's Markdown reference or the package READMEs.

## Start with a working example

1. Use `fui search "confirm delete" --json` with the user's intent. Read the closest result and its example names. The name of an attribute, event, prop or variable works too, such as `fui search data-format --json`.
2. Run `fui docs alert-dialog --format html --json` with the chosen component and format. The formats are `html`, `tailwind` and `react`. For a particular pattern use `--example`, for example `fui docs dialog --example closes-after-saving --format react --json`. The guides are there as text, such as `fui docs validation`, `fui docs server-html` and `fui docs tokens`. `fui docs guides` lists them all.
3. Adapt the returned code and any accompanying layout CSS. Keep required parts, labels, trigger relationships, unique IDs, keyboard behavior and focus return. Replace sample data, URLs and simulated requests. Handle failure before closing a real save dialog. Use the existing theme and `--fui-*` tokens.

## Use one setup per surface

1. With `fui build`, link the scoped `forma.min.css` and the generated `forma.min.js` when needed. The script starts automatically. Leave `forma-assets/` next to the CSS. Module imports such as `/forma/src/index.js` need the `forma` folder of the package, and so does the file of a look such as `/forma/styles/themes/mist.css`.
2. Tailwind still builds the app's utilities. Match the project's existing theme imports and literal class names. Keep the project's original `@source` scope.
3. React components own their behavior. Use public exports from `formafui/react`. Put interactive examples inside a client boundary when the framework requires one. Avoid running a second initializer on the same components.
4. Components inherit the page font. Keep the project's typography. For a new page, give the body `background: var(--fui-bg)`, `color: var(--fui-text)` and `font: var(--fui-type-base) / 1.5 var(--fui-font, system-ui, sans-serif)`, or the matching utilities. To match the catalog, load the optional DM Sans stylesheet after the main styles with `formafui/styles/typography.css` in a bundler or `/forma/styles/typography.css` on your server.

## Verify the change

Use the same inputs as the affected build, for example `fui check -i ./sources/styles.css --json`. Review warnings in the context of the rendered template. Keep component names literal where practical. For runtime values, identify the actual possibilities before suggesting `--include`. Use the project's type checker for React props.

Run the relevant existing builds and tests. Verify the interaction and focus behavior in a browser when available. Check the reported behavior list for unnecessary modules and confirm that unrelated bundles stay unchanged.

<!-- fui 96c252af9c5eeeb2 -->
