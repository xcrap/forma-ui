import { useId } from 'react';
import { Field, Input } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <Field>
      <label htmlFor={id}>Publication URL</label>
      <div data-part="prefix">
        <span>journal.site/</span>
        <Input
          id={id}
          name="slug"
          defaultValue="field-notes"
          aria-describedby={id + '-hint'}
          spellCheck={false}
        />
      </div>
      <small data-part="hint" id={id + '-hint'}>
        Use lowercase letters, numbers and hyphens.
      </small>
    </Field>
  );
}
