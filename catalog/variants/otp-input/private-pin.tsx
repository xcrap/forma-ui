import { OtpInput } from '@forma-ui/react';

export default function Example() {
  return (
    <OtpInput
      id="private-pin"
      label="Private release PIN"
      name="pin"
      masked
      length={4}
      autoComplete="off"
    />
  );
}
