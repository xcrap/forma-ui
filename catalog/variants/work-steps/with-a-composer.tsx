import { useRef, useState, type ReactNode } from 'react';
import {
  Composer,
  Heading,
  Icon,
  Stack,
  WorkSteps,
  type AnswerStream,
  type WorkState,
  type WorkStep,
} from 'formafui/react';

const wait = (time: number) => new Promise((done) => setTimeout(done, time));

const known: Record<string, string> = {
  holiday:
    'You have 25 days a year, and the last week of December is free for everybody.\n\nAsk for your days two weeks before. Marta sees to it on Mondays.',
  travel:
    'Book the train yourself and send the receipt within a month.\n\nA hotel may cost up to €140 a night.',
};
// This page answers by itself. In an app, give `answer` the body of the response.
async function* write(question: string) {
  const topic = Object.keys(known).find((word) => question.toLowerCase().includes(word));
  const words = topic
    ? known[topic]!
    : 'The handbook says nothing about this. Ask me about holidays or travel.';
  for (const word of words.split(/(?<=\s)/)) {
    await wait(30);
    yield word;
  }
}

interface Talk {
  question: string;
  state: WorkState;
  label?: string | undefined;
  steps: WorkStep[];
  answer?: ReactNode | AnswerStream;
}
const first: Talk = {
  question: 'When does the office close on Fridays?',
  state: 'done',
  label: 'Looked in 2 places',
  steps: [
    { id: 'handbook', label: 'Read the handbook', detail: '48 pages', state: 'done' },
    { id: 'calendar', label: 'Checked the calendar', state: 'done' },
  ],
  answer: <p>At four. On the other days it is open until six.</p>,
};

export default function Example() {
  const [talk, setTalk] = useState(first);
  const [isBusy, setBusy] = useState(false);
  const turn = useRef(0);

  async function ask(question: string) {
    const mine = ++turn.current;
    setBusy(true);
    setTalk({
      question,
      state: 'working',
      steps: [{ id: 'look', label: 'Reading the handbook', state: 'working' }],
    });
    await wait(1400);
    if (mine !== turn.current) return;
    setTalk({
      question,
      state: 'done',
      label: 'Looked in the handbook',
      steps: [{ id: 'look', label: 'Read the handbook', state: 'done' }],
      answer: write(question),
    });
  }
  function stop() {
    turn.current++;
    setBusy(false);
    setTalk({ ...talk, state: 'stopped', label: undefined });
  }

  return (
    <Stack
      style={{
        gridTemplateRows: 'auto 1fr',
        inlineSize: '30rem',
        maxInlineSize: '100%',
        minBlockSize: '21rem',
        gap: 'var(--fui-space-6)',
      }}
    >
      <Heading level={3} id="desk-question">
        {talk.question}
      </Heading>
      <WorkSteps
        aria-labelledby="desk-question"
        state={talk.state}
        label={talk.label}
        steps={talk.steps}
        answer={talk.answer}
        onAnswerEnd={() => setBusy(false)}
      />
      <Composer
        inline
        hideLabel
        label="Ask about the office"
        placeholder="Ask about holidays or travel…"
        submitKey="enter"
        clearLabel={false}
        maxRows={3}
        sendLabel="Ask"
        sendIcon={<Icon name="arrow-up" />}
        busy={isBusy}
        onStop={stop}
        onSend={(text, _data, form) => {
          form.reset();
          ask(text.trim());
        }}
      />
    </Stack>
  );
}
