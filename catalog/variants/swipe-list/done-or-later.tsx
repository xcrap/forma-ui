import { useRef, useState } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  Description,
  Icon,
  Item,
  SwipeAction,
  SwipeList,
  SwipeListItem,
  ToastRegion,
} from 'formafui/react';
import { notifyUndo } from 'formafui/undo';

const week = [
  { title: 'Book the ferry', list: 'Islands, in May', due: 'Today' },
  { title: 'Send the floor plan', list: 'Apartment', due: 'Today' },
  { title: 'Order bread for Sunday', list: 'Kitchen', due: 'Friday' },
  { title: 'Fetch the bike from Rui', list: 'Errands', due: 'Friday' },
];

export default function Example() {
  const [tasks, setTasks] = useState(week);
  const notices = useRef<HTMLDivElement>(null);

  function put(task: (typeof week)[number], said: string) {
    setTasks((all) => all.filter((one) => one !== task));
    notifyUndo(said, {
      region: notices.current ?? undefined,
      undo: () => setTasks((all) => week.filter((one) => one === task || all.includes(one))),
    });
  }

  return (
    <Card style={{ inlineSize: '28rem', maxInlineSize: '100%' }}>
      <CardHeader>
        <CardTitle>This week</CardTitle>
        <Description>
          {tasks.length === 1 ? '1 task to do' : tasks.length + ' tasks to do'}
        </Description>
      </CardHeader>
      <SwipeList aria-label="This week" style={{ '--fui-item-height': '4rem' }}>
        {tasks.map((task) => (
          <SwipeListItem
            key={task.title}
            onAction={(value) => put(task, value === 'done' ? 'Done' : 'Back on Monday')}
          >
            <Item
              description={task.list}
              trailing={task.due}
              actions={
                <>
                  <SwipeAction
                    side="start"
                    value="done"
                    label="Done"
                    icon={<Icon name="check" />}
                    tone="success"
                    leaves
                  />
                  <SwipeAction
                    value="snooze"
                    label="Snooze"
                    icon={<Icon name="clock" />}
                    tone="warning"
                    leaves
                  />
                </>
              }
            >
              {task.title}
            </Item>
          </SwipeListItem>
        ))}
      </SwipeList>
      <ToastRegion ref={notices} stack />
    </Card>
  );
}
