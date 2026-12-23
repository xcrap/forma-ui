import { Button, ButtonGroup, Cluster, Icon, Toggle } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <ButtonGroup label="Text style">
        <Toggle size="sm" aria-label="Bold" defaultPressed>
          <Icon name="bold" />
        </Toggle>
        <Toggle size="sm" aria-label="Italic">
          <Icon name="italic" />
        </Toggle>
        <Toggle size="sm" aria-label="Quote">
          <Icon name="quote" />
        </Toggle>
      </ButtonGroup>
      <ButtonGroup label="History">
        <Button size="sm" variant="secondary" iconOnly aria-label="Undo">
          <Icon name="undo" />
        </Button>
        <Button size="sm" variant="secondary" iconOnly aria-label="Redo" disabled>
          <Icon name="redo" />
        </Button>
      </ButtonGroup>
    </Cluster>
  );
}
