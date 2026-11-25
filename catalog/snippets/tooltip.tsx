import { Tooltip } from '@forma-ui/react';

export default function Example() {
  return (
    <Tooltip content="Edit the introduction and format paragraphs">
      <a data-ui="button" data-variant="secondary" href="/#/editor">
        Open editor
      </a>
    </Tooltip>
  );
}
