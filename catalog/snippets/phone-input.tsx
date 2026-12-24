import { PhoneInput } from '@forma-ui/react';

export default function Example() {
  return (
    <PhoneInput
      name="phone"
      label="Contact number"
      defaultCountry="PT"
      placeholder="+351 912 345 678"
      countries={[
        { code: 'PT', prefix: '+351', label: 'Portugal' },
        { code: 'GB', nationalPrefix: '0', prefix: '+44', label: 'UK' },
        { code: 'US', nationalPrefix: '1', prefix: '+1', label: 'US' },
      ]}
    />
  );
}
