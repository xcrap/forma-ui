import { useState } from 'react';
import {
  Button,
  Heading,
  Stack,
  WorkSteps,
  type AnswerStream,
  type WorkState,
} from 'formafui/react';

const wait = (time: number) => new Promise((done) => setTimeout(done, time));

const send = {
  working: 'Sending the message',
  waiting: 'Send it to 12 people?',
  done: 'Sent the message',
  skipped: 'Did not send it',
};

// In an app these words come from your server.
async function* write(isSent: boolean) {
  yield isSent
    ? 'Everybody at Harbor Street knows about Tuesday. Two of them have no email address, so their message went out as a text.'
    : 'The message is in your drafts. Change what you like, and send it when you are ready.';
}

export default function Example() {
  const [state, setState] = useState<WorkState>('waiting');
  const [step, setStep] = useState<keyof typeof send>('waiting');
  const [sent, setSent] = useState(0);
  const [answer, setAnswer] = useState<AnswerStream>();

  async function reply(value: string) {
    const isSent = value === 'yes';
    if (isSent) {
      setState('working');
      setStep('working');
      for (const count of [3, 7, 12]) {
        await wait(450);
        setSent(count);
      }
    }
    setStep(isSent ? 'done' : 'skipped');
    setState('done');
    setAnswer(write(isSent));
  }

  return (
    <Stack style={{ inlineSize: '30rem', maxInlineSize: '100%', gap: 'var(--fui-space-6)' }}>
      <Heading level={3} id="water-question">
        Tell Harbor Street that the water is off on Tuesday
      </Heading>
      <WorkSteps
        aria-labelledby="water-question"
        state={state}
        label={state === 'done' ? (sent ? 'Sent to 12 people' : 'Nothing was sent') : undefined}
        steps={[
          {
            id: 'people',
            label: 'Found everybody who lives there',
            detail: '12 people',
            state: 'done',
          },
          { id: 'words', label: 'Wrote the message', detail: 'in 2 languages', state: 'done' },
          {
            id: 'send',
            label: send[step],
            detail: sent ? `${sent} of 12` : undefined,
            state: step,
          },
        ]}
        ask={
          <>
            <p>
              “The water is off on Tuesday from 9:00 to 11:00. Please fill a bottle before that.”
            </p>
            <Button type="submit" value="yes" size="sm">
              Send
            </Button>
            <Button type="submit" value="no" size="sm" variant="ghost">
              Keep as a draft
            </Button>
          </>
        }
        onReply={reply}
        answer={answer}
      />
    </Stack>
  );
}
