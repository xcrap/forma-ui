import { DatePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <DatePicker
      name="deadline"
      label="Submission deadline"
      defaultValue="2027-03-31"
      min="2027-03-01"
      max="2027-03-31"
      required
    />
  );
}
