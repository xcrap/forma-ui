import { PhoneInput } from '@forma-ui/react';

export default function Example() {
  return (
    <PhoneInput
      id="joined-fields-field"
      label="Studio contact"
      name="telephone"
      layout="joined"
      countries={[
        { code: 'PT', prefix: '+351', label: 'Portugal' },
        { code: 'ES', prefix: '+34', label: 'Spain' },
        { code: 'GB', prefix: '+44', label: 'UK', nationalPrefix: '0' },
      ]}
      defaultCountry="PT"
      placeholder="912 345 678"
    />
  );
}
