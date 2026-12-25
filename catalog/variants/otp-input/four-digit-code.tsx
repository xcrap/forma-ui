import { OtpInput } from 'formafui/react';

export default function Example() {
  return (
    <OtpInput length={4} name="code" label="Four-digit access code" placeholder="0000" required />
  );
}
