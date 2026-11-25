import { Dropdown, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Dropdown label="Open workspace" triggerProps={{ variant: 'secondary' }}>
      <a href="/examples/html/">
        <Icon name="file-text" /> Story register
      </a>
      <a href="/#/kanban">
        <Icon name="layers" /> Production board
      </a>
      <a href="/#/chart">
        <Icon name="globe" /> Readership
      </a>
    </Dropdown>
  );
}
