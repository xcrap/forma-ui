import { Autocomplete } from '@forma-ui/react';

export default function Example() {
  return (
    <Autocomplete
      name="location"
      label="Saved location"
      defaultValue="Horta"
      suggestions={['Horta', 'Lajes do Pico', 'Ponta Delgada', 'Praia da Vitória', 'Velas']}
    />
  );
}
