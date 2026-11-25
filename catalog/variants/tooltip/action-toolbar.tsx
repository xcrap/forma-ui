import { Tooltip, Cluster, Icon } from '@forma-ui/react';
export default function Example() {
  return (
    <Cluster role="group" aria-label="Publication tools">
      <Tooltip position="bottom" content="Format headings, lists and paragraphs">
        <a
          data-ui="button"
          data-size="sm"
          data-variant="secondary"
          href="/#/editor"
          aria-label="Open editor"
        >
          <Icon name="pencil" />
        </a>
      </Tooltip>
      <Tooltip position="right" content="Move stories through production stages">
        <a
          data-ui="button"
          data-size="sm"
          data-variant="secondary"
          href="/#/kanban"
          aria-label="Open board"
        >
          <Icon name="grid" />
        </a>
      </Tooltip>
    </Cluster>
  );
}
