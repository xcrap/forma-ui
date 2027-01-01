import { useState } from 'react';
import {
  Button,
  Heading,
  Stack,
  WorkSteps,
  type AnswerStream,
  type WorkState,
  type WorkStep,
} from 'formafui/react';

const wait = (time: number) => new Promise((done) => setTimeout(done, time));

const before: WorkStep[] = [
  { id: 'receipts', label: 'Collected the receipts', detail: '212 receipts', state: 'done' },
  {
    id: 'bank',
    label: 'Matched them with the bank',
    state: 'done',
    steps: [
      { id: 'main', label: 'Main account', detail: '164 payments', state: 'done' },
      { id: 'card', label: 'Company card', detail: '48 payments', state: 'done' },
    ],
  },
  { id: 'tax', label: 'Worked out the tax', detail: '€3,418', state: 'done' },
];
const report: Record<string, Omit<WorkStep, 'id'>> = {
  failed: {
    label: 'Send the report to the tax office',
    detail: 'The office did not answer',
    state: 'failed',
  },
  working: { label: 'Sending the report to the tax office', state: 'working' },
  sent: { label: 'Sent the report to the tax office', state: 'done' },
  later: {
    label: 'Send the report to the tax office',
    detail: 'tomorrow at 9:00',
    state: 'skipped',
  },
};
const lines: Record<string, string> = {
  sent: 'Finished in 3 minutes',
  later: 'All but one step is done',
};

// In an app these words come from your server.
async function* write(isSent: boolean) {
  yield isSent
    ? 'April is closed. You owe €3,418 in tax, and it is due on 20 May.'
    : 'I try the tax office again tomorrow at 9:00. The report is due on 15 May, so there is time.';
}

export default function Example() {
  const [state, setState] = useState<WorkState>('failed');
  const [last, setLast] = useState('failed');
  const [answer, setAnswer] = useState<AnswerStream>();

  async function reply(value: string) {
    const isNow = value === 'again';
    if (isNow) {
      setState('working');
      setLast('working');
      await wait(1600);
    }
    setLast(isNow ? 'sent' : 'later');
    setState('done');
    setAnswer(write(isNow));
  }

  return (
    <Stack style={{ inlineSize: '30rem', maxInlineSize: '100%', gap: 'var(--fui-space-6)' }}>
      <Heading level={3} id="books-question">
        Close the books for April
      </Heading>
      <WorkSteps
        aria-labelledby="books-question"
        state={state}
        label={lines[last]}
        steps={[...before, { id: 'report', ...report[last]! }]}
        ask={
          <>
            <p>Everything before this is kept. Only the last step starts again.</p>
            <Button type="submit" value="again" size="sm">
              Try again
            </Button>
            <Button type="submit" value="later" size="sm" variant="ghost">
              Tomorrow
            </Button>
          </>
        }
        onReply={reply}
        answer={answer}
      />
    </Stack>
  );
}
