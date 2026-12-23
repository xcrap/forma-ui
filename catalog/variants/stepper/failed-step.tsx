import { Stepper } from '@forma-ui/react';

export default function Example() {
  return (
    <Stepper
      label="Upload to the archive"
      current="credits"
      steps={[
        { value: 'files', label: 'Choose files' },
        {
          value: 'credits',
          label: 'Add credits',
          description: 'Two photographs have no name.',
          state: 'error',
        },
        { value: 'send', label: 'Send' },
      ]}
    />
  );
}
