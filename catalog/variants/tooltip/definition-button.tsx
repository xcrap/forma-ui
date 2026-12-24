import { Field, Input, Tooltip, Button, Icon, Cluster } from '@forma-ui/react';
export default function Example() {
  return (
    <Field>
      <Cluster>
        <label htmlFor="license-credit">Image credit</label>
        <Tooltip activatable position="right" content="As written in the license">
          <Button size="sm" variant="ghost" iconOnly aria-label="About image credit">
            <Icon name="info" />
          </Button>
        </Tooltip>
      </Cluster>
      <Input id="license-credit" name="credit" placeholder="Photographer or agency" />
    </Field>
  );
}
