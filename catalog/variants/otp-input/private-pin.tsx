import { OtpInput } from 'formafui/react';

export default function Example() {
  return (
    <OtpInput
      id="private-pin-field"
      label="Private release PIN"
      name="pin"
      masked
      length={4}
      autoComplete="off"
    />
  );
}
