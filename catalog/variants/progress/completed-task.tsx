import { useId } from 'react';
import { Field, Progress } from '@forma-ui/react';

export default function Example() {
  const progressId = useId();
  return (
    <Field>
      <label htmlFor={progressId}>
        Issue preparation
        {' · 100%'}
      </label>
      <Progress id={progressId} max={100} value={100} data-tone="success" />
    </Field>
  );
}
