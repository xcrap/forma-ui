import { Autocomplete } from '@forma-ui/react';

export default function Example() {
  return (
    <Autocomplete
      id="minimum-query"
      label="Find a contributor"
      name="contributor"
      placeholder="Type at least two letters"
      minQueryLength={2}
      suggestions={[
        'Ana Freitas',
        'Inês Mota',
        'João Costa',
        'Joana Martins',
        'Marta Rocha',
        'Rita Andrade',
      ]}
    />
  );
}
