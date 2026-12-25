import { Autocomplete } from 'formafui/react';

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
