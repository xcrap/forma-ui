# Forma UI for React

Typed React 19 components with the styles and behaviors of `@forma-ui/core`. Forma is a pre-alpha prototype: props and names may still change.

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

Each component starts its own behavior, so there is no `enhance()` to call. They render on the server, work before their script is there where the browser allows it, and hold their own state unless you pass `value`, `open` or the like.

`@forma-ui/react` has every component, and a bundler keeps only the ones that you use. The smaller entries, such as `@forma-ui/react/primitives` and `@forma-ui/react/rich`, are for tools that do not. The types for `--fui-` variables in `style` come with any of them.

It works in Chrome and Edge 123, Firefox 125, Safari 17.5 and all later ones.

[MIT license](LICENSE).
