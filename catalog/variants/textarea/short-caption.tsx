import { useId } from 'react';
import { Field, Textarea } from '@forma-ui/react';

export default function Example() {
  const textareaId = useId();
  return (
    <Field>
      <label htmlFor={textareaId}>Field notes</label>
      <Textarea
        id={textareaId}
        name="notes"
        rows={2}
        data-resize="vertical"
        readOnly={false}
        defaultValue="The afternoon ferry brought the first visitors to the harbour."
      />
    </Field>
  );
}
