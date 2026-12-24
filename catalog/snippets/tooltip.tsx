import { Tooltip } from '@forma-ui/react';

export default function Example() {
  return (
    <Tooltip content="Edit introduction">
      <a data-fui="button" data-variant="secondary" href="/components/editor/">
        Open editor
      </a>
    </Tooltip>
  );
}
