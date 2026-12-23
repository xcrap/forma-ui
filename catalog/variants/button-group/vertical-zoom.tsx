import { Button, ButtonGroup, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <ButtonGroup label="Map zoom" orientation="vertical">
      <Button variant="secondary" iconOnly aria-label="Zoom in">
        <Icon name="plus" />
      </Button>
      <Button variant="secondary" iconOnly aria-label="Zoom out">
        <Icon name="minus" />
      </Button>
      <Button variant="secondary" iconOnly aria-label="Fit the islands">
        <Icon name="maximize-2" />
      </Button>
    </ButtonGroup>
  );
}
