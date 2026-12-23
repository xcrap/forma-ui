import { useState } from 'react';
import { FormField, Input } from '@forma-ui/react';

export default function Example() {
  const [invalid, setInvalid] = useState(true);
  return (
    <FormField
      label="Contact email"
      hint={!invalid && 'Address is ready to use.'}
      error={invalid && 'Enter the full email address.'}
      required
    >
      <Input
        name="email"
        type="email"
        defaultValue="editor@"
        onInput={(event) => setInvalid(!event.currentTarget.validity.valid)}
      />
    </FormField>
  );
}
