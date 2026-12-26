import { DatePicker } from 'formafui/react';

export default function Example() {
  return (
    <DatePicker
      id="press-day"
      name="press_day"
      label="Press day"
      format="iso"
      defaultValue="2027-03-15"
      min="2027-03-01"
      max="2027-06-30"
      required
    />
  );
}
