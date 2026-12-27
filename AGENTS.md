# Forma UI

A component library for plain HTML and React. The site, the docs and the showcase exist to show it at its best.

## Always use our own components

This is the first rule, and it has no exceptions.

- Everything on the site, in the docs, in the examples and in the showcase is built with Forma UI's own components. That goes for the site's own header, search, menus and settings too.
- Never show a control that the browser or the system draws: no plain `<select>`, `<input>`, `<button>`, `<dialog>`, date picker, tooltip (`title`) or scrollbar. If a visitor sees a system menu, it is a bug.
- A short list of choices is a `Dropdown` with radio rows or a `Segmented`. Both look the same in every browser. A plain `Select` still opens the system's own list on touch screens and in browsers without `appearance: base-select`, so do not use it for the site's own controls.
- If a component is missing, or not good enough, fix it in the library first and use it from there. Do not build a second version for one page.
- CSS for a page is for its layout. Colors, sizes, radius and type come from the `--fui-` variables.

## Design and implementation

Claude owns the visual design of Forma UI, including components, examples, the docs and the showcase. Use Claude Code with Opus 5.6 at xhigh for design decisions. Give Claude the relevant screenshots and the existing Forma components. If a design decision is missing, take it back to Claude.

Codex coordinates the work, implements the design and verifies the result. Show the owner real before and after screenshots for visual changes.

## Look

- Premium, calm and airy: small controls with much room around them, hairlines that are barely seen, one soft shadow, no boxes inside boxes.
- No illustrations or drawings. Type, space and working components carry a page.
- Color is for the main action, what is selected and what has a meaning.
- Light, dark, RTL, forced colors, reduced motion, touch (44 px) and no JavaScript all have to work.

## Work

- Everything public carries our own name, so nothing mixes with another library: the attribute is `data-fui`, events are `fui:…`, variables `--fui-…`. Private variables start with `--_`.
- Before a control is written, check what the browser already does (Modern Web Guidance), and build on the native element.
- Look at every change in light and dark, on a wide screen and on a phone, before it is called done.
- Commit on `main` after the local checks pass.

## Fast feedback while editing

Use one local coordinator. Agents should run focused checks and leave the full verification to one person. In a shared checkout, coordinate builds since they replace the same output folders.

1. Run `bun run check:changed` to select changed components and related examples. Shared and unknown files trigger a full check. Use `bun run check:changed tags-input` to name the component yourself.
2. Run a specific behavior file with `bun run check:changed --suite narrow tags-input`. Append `--watch` to that narrow layout check to rebuild CSS and rerun it as you edit the Tailwind styles. Restart it after changing JavaScript or test code.
3. Focused checks are for feedback only. Run `bun run check` once before committing. It rebuilds from source and runs every suite, with timings. Do not start a full check per agent or per edit.

## Local checks and releases

1. **Run the checks locally before you commit.** From the repository root, use `bun run check`. It runs formatting, all nine library suites, Rust tests, CLI checks and archive verification for this machine. See [RELEASE.md](RELEASE.md) for prerequisites. Coordinate one full check at a time on the same machine. Full checks queue across checkouts that share a user and temporary directory. This uses `lockf` on macOS and `flock` where available on Linux. On other systems, wait for the previous full run to finish. Each one rebuilds and runs every suite. Focused checks stay independent, so coordinate builds that replace `dist/`.
2. The nine suites are `check:catalog`, `check:playgrounds`, `check:a11y`, `check:behaviors`, `check:control`, `check:theme`, `check:advanced-forms`, `check:packages` and `check:public`. Use a focused command such as `bun run check:a11y` while fixing a failure.
3. **GitHub checks every push again.** The repository is public, so the standard machines of GitHub are free. [ci.yml](.github/workflows/ci.yml) runs for every push to `main` and every pull request. [native.yml](.github/workflows/native.yml) builds and tests `fui` on Windows and Linux when something changes that ends up in it. Start it by hand for a new version, so it also covers both kinds of Mac. [website.yml](.github/workflows/website.yml) then puts the site online at https://xcrap.github.io/forma-ui/, but only when every check of ci.yml has passed. In the site and its examples, write addresses from the top: `/components/button/`. The build adds the rest. After a push, look at the result and fix what fails there. A check that fails only now and then is a fault too: do not just run it again. Find the cause with [repeat.yml](.github/workflows/repeat.yml), which repeats one check on ten machines. In a check, never set a shorter time limit than `patience` in [patience.mjs](scripts/patience.mjs). Measure short waits inside the page, because the machine can be too busy to ask in time. Use only standard machines, because GitHub charges for the larger ones. If the repository ever becomes private again, make both workflows manual first.
4. For a new version, follow [RELEASE.md](RELEASE.md). Report exactly which systems have a tested `fui`. Never reuse an archive from an older commit.

## Versions

- One plain number for everything: the npm package `formafui`, the `fui` command and the docs. A fix is `bun run bump patch` (0.1.1), something new is `bun run bump minor` (0.2.0).
- No previews, no suffixes such as `-preview.5`, no Git tags and no GitHub releases.
- Bump only when the owner asks for a new version. It gives `## Next` in the changelog its number and the day.
- Everything is one package, `formafui`. The project is called Forma UI, and `data-fui`, `--fui-` and `fui` stay. Publish to npm only when the owner asks for it: when every check is green, start [publish.yml](.github/workflows/publish.yml) by hand on `main`. It never starts by itself.

## Changelog

The site shows [CHANGELOG.md](CHANGELOG.md) at `/changelog/`. It is the only place to write, and the page follows by itself.

- Every change that somebody who uses Forma UI can notice gets a line under `## Next`, in the same commit: a new component or option, a fix, another look, default or name, and anything new in the `fui` command. Work on the docs site, the checks and the inside of the code gets none. If there is no `## Next` at the top, add it.
- Put the line in its group. The groups, in this order: `### Look at these when you update`, `### New components`, `### New in components`, `### Tailwind and the fui command`, `### Fixed in components`, `### Fixed in React`.
- Something that can break a page or look different after an update goes in the first group, and says what to do.
- One or two plain sentences: what is different for the reader, not how it was built. Write the name of a new component in bold, so the page links to it.
- Before a bump, write one or two sentences that sum up the version, right under its heading.
- A new component also gets its day in [additions.ts](catalog/additions.ts). The site then marks it as new for a month. A check fails without it.
