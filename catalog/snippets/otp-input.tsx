import { OtpInput } from '@forma-ui/react';

export default function Example() {
  return (
    <OtpInput
      label="Six-digit verification code"
      name="code"
      length={6}
      placeholder="000000"
      required
    />
  );
}
