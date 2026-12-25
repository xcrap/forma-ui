import { OtpInput } from 'formafui/react';

export default function Example() {
  return (
    <OtpInput label="Code from your message" name="code" length={6} groups={[3, 3]} required />
  );
}
