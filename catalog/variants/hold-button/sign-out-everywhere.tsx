import { useId, useRef, useState } from 'react';
import { notify } from 'formafui';
import { HoldButton, Stack, ToastRegion } from 'formafui/react';

// Stands in for a request to your server.
const send = () => new Promise((resolve) => setTimeout(resolve, 900));

export default function Example() {
  const region = useRef<HTMLDivElement>(null);
  const [isAlone, setAlone] = useState(false);
  const hint = useId();
  async function signOut() {
    await send();
    setAlone(true);
    if (region.current) notify(region.current, 'You get an email with the three devices.');
  }
  return (
    <Stack>
      <div data-fui="settings-row">
        <span>
          <strong>{isAlone ? 'Signed in on this laptop only' : 'Signed in on four devices'}</strong>
          <small id={hint}>This laptop stays signed in.</small>
        </span>
        <HoldButton
          doneTick="stay"
          doneLabel="Signed out"
          aria-describedby={hint}
          onClick={signOut}
        >
          Hold to sign out the others
        </HoldButton>
      </div>
      <ToastRegion ref={region} />
    </Stack>
  );
}
