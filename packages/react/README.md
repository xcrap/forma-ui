# Forma UI for React

Typed React 19 components with the styles and behaviors of `@forma-ui/core`. Component names and props may change before the first alpha release.

## Offline reference

Run `fui docs dialog --format react` with the [native CLI](https://github.com/xcrap/forma-ui#install-the-cli-once). Use `fui search "confirm delete"` to find an example or `fui check -i ./src` to inspect a source directory. See the [coding agent guide](https://github.com/xcrap/forma-ui#offline-examples-and-coding-agents) for JSON output and the optional skill. The [release downloads](https://github.com/xcrap/forma-ui/releases) include the complete Markdown reference in the docs ZIP.

## Install from a local build

Run `bun install` and `bun run pack:release` in the Forma UI workspace. Copy the core and React archives from `dist/release/` into your React 19 application directory and install both together.

Keep the archives next to your app’s `package.json` for future installs. The first command tells Bun to resolve the shared core dependency from the local archive.

```sh
bun pm pkg set overrides.@forma-ui/core=./forma-ui-core-0.1.0-preview.5.tgz
bun add ./forma-ui-core-0.1.0-preview.5.tgz ./forma-ui-react-0.1.0-preview.5.tgz
```

When switching to registry versions, remove the local override with `bun pm pkg delete overrides.@forma-ui/core`.

## Open a dialog

Load the standalone stylesheet once in your application. If you use `@forma-ui/tailwind`, omit the standalone stylesheet and follow the Tailwind package instructions.

```tsx
import '@forma-ui/core/styles.css';
import { Dialog, DialogClose } from '@forma-ui/react';

export function Review() {
  return (
    <Dialog title="Review article" trigger="Open review">
      <DialogClose>Done</DialogClose>
    </Dialog>
  );
}
```

Components support server rendering and start their own behaviors on the client. Call `enhance()` only for plain HTML that you manage separately. To control this dialog from React, pass `open` and `onOpenChange` to `Dialog`.

Import named components from `@forma-ui/react` or use a family entry such as `@forma-ui/react/primitives` or `@forma-ui/react/rich`. Both approaches include TypeScript declarations for `--fui-` custom properties in `style`.

It works in Chrome and Edge 123, Firefox 125, Safari 17.5 and all later ones.

Made by [Cesar Couto](https://www.cesarcouto.com). [MIT license](LICENSE).
