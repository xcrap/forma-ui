import { PhoneInput } from '@forma-ui/react';

export default function Example() {
  return (
    <PhoneInput
      id="guest-phone"
      name="mobile"
      label="Mobile number"
      defaultCountry="PT"
      countryOrder={['PT', 'ES', 'FR']}
    />
  );
}
