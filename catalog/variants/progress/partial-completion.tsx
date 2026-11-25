import { useId } from 'react';
import { Field, Progress } from '@forma-ui/react';

export default function Example() {
  const progressId = useId();
  return (
    <Field>
      <label htmlFor={progressId}>
        Issue preparation
        {' · 25%'}
      </label>
      <Progress id={progressId} max={100} value={25} data-tone="warning" />
    </Field>
  );
}
