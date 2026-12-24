import { DatePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <DatePicker
      id="born"
      label="Date of birth"
      name="born"
      min="1920-01-01"
      max="2011-12-31"
      startView="years"
    />
  );
}
