import { HoldButton, Icon } from 'formafui/react';

export default function Example() {
  return (
    <HoldButton
      shape="round"
      tone="danger"
      icon={<Icon name="volume-x" />}
      duration={1500}
      doneTick
      doneLabel="Off the air"
    >
      Hold to end the broadcast
    </HoldButton>
  );
}
