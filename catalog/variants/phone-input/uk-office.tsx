import { PhoneInput } from '@forma-ui/react';

export default function Example() {
  return (
    <PhoneInput
      name="office_phone"
      label="Office telephone"
      defaultCountry="GB"
      defaultValue="+442079460123"
    />
  );
}
