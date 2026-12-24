import { Progress } from '@forma-ui/react';

export default function Example() {
  return (
    <Progress
      tone="success"
      steps={5}
      value={3}
      max={5}
      label="Checks before print"
      valueText="3 of 5"
    />
  );
}
