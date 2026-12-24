import { Button, FormField, Input, Popover, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Popover
      trigger="Print order, 2,100 copies"
      label="Print order"
      width="trigger"
      align="start"
      narrow="sheet"
    >
      <Stack>
        <FormField id="order-copies" label="Copies">
          <Input type="number" defaultValue={2100} min={100} step={100} />
        </FormField>
        <Button data-popover-close="">Save order</Button>
      </Stack>
    </Popover>
  );
}
