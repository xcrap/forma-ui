import { Stepper } from '@forma-ui/react';

export default function Example() {
  return (
    <Stepper
      label="Publish a story"
      current="review"
      steps={[
        { value: 'write', label: 'Write', description: 'Text and headline' },
        { value: 'illustrate', label: 'Illustrate', description: 'Photographs and credits' },
        { value: 'review', label: 'Review', description: 'Facts and copy' },
        { value: 'publish', label: 'Publish', description: 'Date and edition' },
      ]}
    />
  );
}
