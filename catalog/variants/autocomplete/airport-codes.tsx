import { Autocomplete } from '@forma-ui/react';

export default function Example() {
  return (
    <Autocomplete
      id="airport-codes-field"
      label="Arrival airport"
      name="airport"
      placeholder="City or airport code"
      suggestions={[
        { label: 'Ponta Delgada', value: 'PDL' },
        { label: 'Lajes', value: 'TER' },
        { label: 'Horta', value: 'HOR' },
        { label: 'Santa Maria', value: 'SMA' },
      ]}
    />
  );
}
