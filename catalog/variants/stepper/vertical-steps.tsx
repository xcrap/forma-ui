import { Stepper } from '@forma-ui/react';

export default function Example() {
  return (
    <Stepper
      orientation="vertical"
      label="Edition progress"
      current="proof"
      steps={[
        { value: 'plan', label: 'Plan the issue', description: 'Eight stories, two maps.' },
        { value: 'layout', label: 'Lay out the pages', description: 'Finished on Tuesday.' },
        { value: 'proof', label: 'Check the proof', description: 'Due back from Horta at noon.' },
        { value: 'print', label: 'Send to print' },
      ]}
    />
  );
}
