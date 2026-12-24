import { Callout } from '@forma-ui/react';

export default function Example() {
  return (
    <Callout
      className="timetable"
      heading="The ferry leaves at 07:30"
      parts={{ heading: { style: { fontSize: '1.5rem' }, 'data-testid': 'departure' } }}
    >
      Be at the pier ten minutes before.
    </Callout>
  );
}
