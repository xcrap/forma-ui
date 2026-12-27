import { useRef, useState, type CSSProperties } from 'react';
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Checkbox,
  CheckboxGroup,
  Cluster,
  FormField,
  Input,
  Stepper,
  Text,
} from 'formafui/react';

const flow = [
  { value: 'title', label: 'Title' },
  { value: 'islands', label: 'Islands' },
  { value: 'date', label: 'Date' },
  { value: 'confirm', label: 'Confirm' },
];
const islands = ['Faial', 'Flores', 'Pico', 'São Jorge'];

export default function Example() {
  const [at, setAt] = useState(1);
  const [reached, setReached] = useState(1);
  const next = useRef<HTMLButtonElement>(null);
  const last = flow.length - 1;
  const done = at > last;
  function go(index: number) {
    setAt(index);
    setReached(Math.max(reached, index));
  }
  function restart() {
    setAt(0);
    setReached(0);
  }
  return (
    <Card id="edition-flow" layout="panel" style={{ '--fui-panel-width': '100%' } as CSSProperties}>
      <CardHeader>
        <Stepper
          label="New edition"
          complete={done}
          current={flow[at]?.value}
          onStepSelect={done ? undefined : (value) => go(flow.findIndex((s) => s.value === value))}
          steps={flow.map((step, index) => ({
            ...step,
            state: index !== at && index < reached ? 'complete' : undefined,
            selectable: index <= reached,
          }))}
        />
      </CardHeader>
      <CardBody style={{ minBlockSize: '8.5rem' }}>
        <div hidden={at !== 0}>
          <FormField label="Title" hint="Readers see it on the cover.">
            <Input id="edition-title" name="edition" defaultValue="Between the tides" />
          </FormField>
        </div>
        <div hidden={at !== 1}>
          <CheckboxGroup layout="inline">
            <legend>Islands in this edition</legend>
            <Cluster>
              {islands.map((island, index) => (
                <label key={island}>
                  <Checkbox name="island" value={island} defaultChecked={index < 2} /> {island}
                </label>
              ))}
            </Cluster>
          </CheckboxGroup>
        </div>
        <div hidden={at !== 2}>
          <FormField label="Publication date" hint="The printer needs nine days.">
            <Input id="edition-date" type="date" name="date" defaultValue="2027-05-12" />
          </FormField>
        </div>
        <div hidden={at !== 3}>
          <Text>
            The desk can add stories as soon as the edition exists. You can still change its title
            and date later.
          </Text>
        </div>
        <div hidden={!done}>
          <Text>The edition is ready. Its first stories can go in.</Text>
        </div>
      </CardBody>
      <CardFooter>
        <Cluster align="between">
          <Button
            variant="secondary"
            size="sm"
            disabled={at === 0 || done}
            onClick={() => {
              go(at - 1);
              // A button that is switched off cannot keep the focus.
              if (at === 1) next.current?.focus();
            }}
          >
            Back
          </Button>
          <Button ref={next} size="sm" onClick={() => (done ? restart() : go(at + 1))}>
            {done ? 'Start again' : at === last ? 'Create edition' : 'Continue'}
          </Button>
        </Cluster>
      </CardFooter>
    </Card>
  );
}
