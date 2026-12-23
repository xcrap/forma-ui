import { FormField, Input, InputAddon, InputGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <FormField
      label="Page budget"
      hint="A feature runs from 4 to 24 pages."
      error="Enter 24 pages or fewer."
    >
      <InputGroup>
        <Input name="pages" type="number" min={4} max={24} defaultValue={32} />
        <InputAddon>pages</InputAddon>
      </InputGroup>
    </FormField>
  );
}
