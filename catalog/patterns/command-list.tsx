import { useRef, useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Cluster,
  CommandPalette,
  Icon,
  Item,
  ItemList,
  Kbd,
  Text,
} from 'formafui/react';

const people = { AF: 'Ana Freitas', JC: 'João Costa', MR: 'Marta Rocha', RM: 'Rui Melo' };
type Initials = keyof typeof people;
type Task = { id: string; title: string; who: Initials; done: boolean };

const start: readonly Task[] = [
  { id: 'captions', title: 'Write the captions for the harbor photos', who: 'MR', done: false },
  { id: 'map', title: 'Redraw the ferry map', who: 'JC', done: false },
  { id: 'proof', title: 'Read the proof of the cheese story', who: 'AF', done: true },
  { id: 'cover', title: 'Choose a cover', who: 'RM', done: false },
];

export default function CommandList() {
  const [tasks, setTasks] = useState(start);
  const [said, setSaid] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const open = tasks.filter((task) => !task.done);

  function run(command: string) {
    const [action, id, who] = command.split(':');
    const task = tasks.find((item) => item.id === id);
    if (!task) return;
    const next =
      action === 'assign' ? { ...task, who: who as Initials } : { ...task, done: !task.done };
    setTasks(tasks.map((item) => (item === task ? next : item)));
    setSaid(
      action === 'assign'
        ? `${task.title}: ${people[next.who]} has it now.`
        : `${task.title}: ${next.done ? 'done' : 'open again'}.`,
    );
  }

  function finish(id: string, button: HTMLButtonElement) {
    // The button goes away, so the focus moves to the one of the next task first.
    const buttons = [...list.current!.querySelectorAll('button')];
    const at = buttons.indexOf(button);
    (buttons[at + 1] ?? buttons[at - 1] ?? list.current)?.focus();
    run('done:' + id);
  }

  return (
    <Card>
      <Cluster align="between">
        <Text size="sm" tone="muted">
          {open.length} of {tasks.length} open
        </Text>
        <CommandPalette
          label="Commands for the winter issue"
          placeholder="Type a task or a name"
          shortcut="/"
          trigger={
            <>
              Commands <Kbd keys={['command', '/']} />
            </>
          }
          onSelect={run}
          items={[
            ...open.map((task) => ({
              value: 'done:' + task.id,
              label: 'Finish: ' + task.title,
              group: 'Tasks',
              icon: <Icon name="check" />,
            })),
            ...tasks.map((task) => ({
              value: 'assign-' + task.id,
              label: 'Assign: ' + task.title,
              group: 'People',
              icon: <Icon name="user" />,
              items: Object.entries(people).map(([initials, name]) => ({
                value: ['assign', task.id, initials].join(':'),
                label: name,
              })),
            })),
          ]}
        />
      </Cluster>
      <ItemList
        ref={list}
        tabIndex={-1}
        aria-label="Tasks for the winter issue"
        style={{ marginBlock: 'var(--fui-space-2)' }}
      >
        {tasks.map((task) => (
          <li key={task.id}>
            <Item
              leading={
                <Avatar size="sm" aria-hidden="true">
                  {task.who}
                </Avatar>
              }
              description={people[task.who]}
              trailing={
                task.done ? (
                  <Badge variant="success">Done</Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={(event) => finish(task.id, event.currentTarget)}
                  >
                    Finish
                  </Button>
                )
              }
            >
              {task.title}
            </Item>
          </li>
        ))}
      </ItemList>
      <Text size="sm" tone="muted" role="status">
        {said || 'Open the commands and type part of a task or a name.'}
      </Text>
    </Card>
  );
}
