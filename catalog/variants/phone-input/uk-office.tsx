import { PhoneInput } from '@forma-ui/react';

export default function Example() {
  return (
    <PhoneInput
      name="office_phone"
      label="Office telephone"
      defaultCountry="GB"
      defaultValue="+442079460123"
      countries={[
        { code: 'GB', label: 'UK', prefix: '+44', nationalPrefix: '0' },
        { code: 'IE', label: 'Ireland', prefix: '+353', nationalPrefix: '0' },
        { code: 'DE', label: 'Germany', prefix: '+49', nationalPrefix: '0' },
      ]}
    />
  );
}
