import { useRef } from 'react';
import { AlertDialog } from '@forma-ui/react';

export default function Example() {
  const attempts = useRef(0);
  async function send() {
    await new Promise((resolve) => setTimeout(resolve, 900));
    attempts.current += 1;
    if (attempts.current === 1) throw new Error('The printer did not answer');
  }
  return (
    <AlertDialog
      id="send-to-print"
      trigger="Send to print"
      title="Send issue 12 to print?"
      description="The printer starts tonight with 2,400&nbsp;copies. Changes after that need a new proof."
      errorText="The printer did not answer. Your issue is safe, so try again."
      confirmLabel="Send to print"
      cancelLabel="Not yet"
      onConfirm={send}
    />
  );
}
