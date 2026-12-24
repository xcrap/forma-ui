import { Tooltip, Cluster, Icon } from '@forma-ui/react';
export default function Example() {
  return (
    <Cluster role="group" aria-label="Publication tools">
      <Tooltip position="bottom" content="Edit the story">
        <a
          data-fui="button"
          data-size="sm"
          data-variant="secondary"
          data-icon-only=""
          href="/components/editor/"
          aria-label="Open editor"
        >
          <Icon name="pencil" />
        </a>
      </Tooltip>
      <Tooltip position="right" content="Track production">
        <a
          data-fui="button"
          data-size="sm"
          data-variant="secondary"
          data-icon-only=""
          href="/components/kanban/"
          aria-label="Open board"
        >
          <Icon name="grid" />
        </a>
      </Tooltip>
    </Cluster>
  );
}
