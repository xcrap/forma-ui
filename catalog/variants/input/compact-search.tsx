import { useId } from 'react';
import { Field, Input } from '@forma-ui/react';

export default function Example() {
  const inputId = useId();
  return (
    <Field>
      <label htmlFor={inputId}>Search stories</label>
      <Input
        id={inputId}
        name="entry"
        type="search"
        controlSize="sm"
        placeholder="Title or keyword…"
      />
    </Field>
  );
}
