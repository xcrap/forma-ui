import { OtpInput } from '@forma-ui/react';

export default function Example() {
  return (
    <OtpInput
      id="alphanumeric-key-field"
      label="Contributor invitation"
      name="invite"
      format="alphanumeric"
      appearance="underline"
      length={6}
      placeholder="ABC123"
      autoCapitalize="characters"
    />
  );
}
