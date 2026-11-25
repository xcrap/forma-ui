import { Autocomplete } from '@forma-ui/react';

export default function Example() {
  return (
    <Autocomplete
      label="Island"
      name="island"
      placeholder="Type an island"
      suggestions={['São Miguel', 'Santa Maria', 'São Jorge', 'Pico', 'Faial']}
    />
  );
}
