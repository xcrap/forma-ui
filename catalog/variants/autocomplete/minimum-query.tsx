import { Autocomplete } from '@forma-ui/react';

export default function Example() {
  return (
    <Autocomplete
      id="minimum-query-field"
      label="Find a contributor"
      name="contributor"
      placeholder="Type at least two letters"
      minQueryLength={2}
      suggestions={['Ana Freitas', 'João Costa', 'Leonor Melo', 'Marta Rocha', 'Rui Melo']}
    />
  );
}
