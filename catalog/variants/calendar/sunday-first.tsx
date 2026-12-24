import { Calendar } from '@forma-ui/react';

export default function Example() {
  return (
    <Calendar
      id="sunday-first-calendar"
      label="Studio session"
      name="session"
      defaultValue="2027-04-04"
      weekStartsOn="sunday"
    />
  );
}
