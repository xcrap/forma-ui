import { Stepper } from '@forma-ui/react';

const form = '/examples/html/?step=';

export default function Example() {
  return (
    <Stepper
      label="Photographer sign-up"
      current="rights"
      steps={[
        { value: 'details', label: 'Your details', href: form + 'details' },
        { value: 'portfolio', label: 'Portfolio', href: form + 'portfolio' },
        { value: 'rights', label: 'Image rights' },
      ]}
    />
  );
}
