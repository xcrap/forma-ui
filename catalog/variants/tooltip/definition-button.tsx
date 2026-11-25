import { Field, Input, Tooltip, Button, Icon, Cluster } from '@forma-ui/react';
export default function Example() {
  return (
    <Field>
      <Cluster>
        <label htmlFor="licence-credit">Image credit</label>
        <Tooltip
          activatable
          position="right"
          content="Use the credit line specified in the photographer’s licence."
        >
          <Button size="sm" variant="ghost" aria-label="About image credit">
            <Icon name="info" />
          </Button>
        </Tooltip>
      </Cluster>
      <Input id="licence-credit" name="credit" placeholder="Photographer or agency" />
    </Field>
  );
}
