import { Callout, Icon } from '@forma-ui/react';

const boat = (
  <svg viewBox="0 0 24 24" width="1em">
    <path d="M3 17l2 4h14l2-4zM11 3v12H4zM13 6v9h6z" fill="currentColor" />
  </svg>
);

export default function Example() {
  return (
    <Callout
      heading="The ferry leaves at 07:30"
      icon={boat}
      dismissible
      parts={{ dismiss: { children: <Icon name="check" /> } }}
    >
      Be at the pier ten minutes before.
    </Callout>
  );
}
