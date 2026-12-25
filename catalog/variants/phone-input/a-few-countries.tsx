import { PhoneInput } from 'formafui/react';

export default function Example() {
  return (
    <PhoneInput
      id="delivery-phone"
      name="delivery"
      label="Delivery contact"
      defaultCountry="IE"
      countries={['DK', 'IE', 'NO', 'PT', 'SE']}
    />
  );
}
