import { useState } from 'react';
import {
  Button,
  Heading,
  SourceMark,
  Stack,
  WorkSteps,
  type AnswerStream,
  type WorkState,
} from 'formafui/react';

const wait = (time: number) => new Promise((done) => setTimeout(done, time));
const payments = '/examples/html/saldo/payments/';

// In an app the steps and the words come from your server.
async function* write(isAllowed: boolean) {
  yield 'April cost €1,180 more than March. ';
  if (isAllowed) {
    yield 'Most of it is the rent, which was paid twice, on 1 and on 3 April';
    yield (
      <SourceMark
        count={1}
        name="bank account"
        href={payments}
        content={
          <Lines
            title="Bank account, April"
            rows={[
              ['1 April', 'Rent, Harbor Street', '€940'],
              ['3 April', 'Rent, Harbor Street', '€940'],
            ]}
          />
        }
      />
    );
    yield '.';
  } else yield 'Most of it is a second invoice for the rent. I cannot say if it was paid twice.';
  yield '\n\nThe other €240 is the insurance, which comes once a year';
  yield (
    <SourceMark
      count={2}
      name="invoice 0407"
      href={payments}
      content={<Lines title="Invoice 0407, 12 April" rows={[['Insurance, one year', '€240']]} />}
    />
  );
  yield '.\n\n';
  yield isAllowed
    ? 'Ask for the €940 back, and April is a month like any other.'
    : 'Let me look in the bank account, and I can tell you.';
}

function Lines({ title, rows }: { title: string; rows: string[][] }) {
  return (
    <>
      <span data-part="meta">{title}</span>
      {rows.map((cells) => (
        <span data-fui="cluster" data-align="between" key={cells[0]}>
          {cells.map((cell) => (
            <span key={cell}>{cell}</span>
          ))}
        </span>
      ))}
    </>
  );
}

const bank = {
  working: 'Looking in the bank account',
  waiting: 'Look in the bank account?',
  done: 'Looked in the bank account',
  skipped: 'Did not look in the bank account',
};

export default function Example() {
  const [state, setState] = useState<WorkState>('waiting');
  const [step, setStep] = useState<keyof typeof bank>('waiting');
  const [answer, setAnswer] = useState<AnswerStream>();

  async function reply(value: string) {
    const isAllowed = value === 'yes';
    if (isAllowed) {
      setState('working');
      setStep('working');
      await wait(1200);
    }
    setStep(isAllowed ? 'done' : 'skipped');
    setState('done');
    setAnswer(write(isAllowed));
  }

  return (
    <Stack style={{ inlineSize: '30rem', maxInlineSize: '100%', gap: 'var(--fui-space-6)' }}>
      <Heading level={3} id="april-question">
        Why did April cost us more than March?
      </Heading>
      <WorkSteps
        aria-labelledby="april-question"
        state={state}
        label={state === 'done' ? 'Worked for 12 seconds' : undefined}
        steps={[
          { id: 'read', label: 'Read the April invoices', detail: '14 invoices', state: 'done' },
          { id: 'march', label: 'Compared them with March', detail: '€1,180 more', state: 'done' },
          { id: 'bank', label: bank[step], state: step },
        ]}
        ask={
          <>
            <p>To see if the rent was paid twice. I can only read there.</p>
            <Button type="submit" value="yes" size="sm">
              Allow
            </Button>
            <Button type="submit" value="no" size="sm" variant="ghost">
              Not now
            </Button>
          </>
        }
        onReply={reply}
        answer={answer}
      />
    </Stack>
  );
}
