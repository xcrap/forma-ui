import { useRef, useState } from 'react';
import {
  Avatar,
  Icon,
  Item,
  SwipeAction,
  SwipeList,
  SwipeListItem,
  ToastRegion,
} from 'formafui/react';
import { notifyUndo } from 'formafui/undo';

const inbox = [
  { from: 'Ana Freitas', text: 'I leave the keys with Rui at the café', time: '9:41' },
  { from: 'Tomás Vale', text: 'The photos from the harbor are ready', time: '9:12' },
  { from: 'Inês Moura', text: 'Lunch on Thursday at the usual place?', time: '8:30' },
  { from: 'Rui Carvalho', text: 'Your bike has a new chain', time: 'Yesterday' },
];

export default function Example() {
  const [messages, setMessages] = useState(inbox);
  const notices = useRef<HTMLDivElement>(null);

  function remove(message: (typeof inbox)[number], said: string) {
    setMessages((all) => all.filter((one) => one !== message));
    notifyUndo(said, {
      region: notices.current ?? undefined,
      undo: () => setMessages((all) => inbox.filter((one) => one === message || all.includes(one))),
    });
  }

  return (
    <div data-fui="stack" style={{ inlineSize: '34rem', maxInlineSize: '100%' }}>
      <SwipeList aria-label="Inbox">
        {messages.map((message) => (
          <SwipeListItem
            key={message.from}
            onAction={(value) => remove(message, value === 'archive' ? 'Archived' : 'Deleted')}
          >
            <Item
              leading={<Avatar name={message.from} aria-hidden="true" />}
              description={message.text}
              trailing={<time>{message.time}</time>}
              actions={
                <>
                  <SwipeAction
                    value="archive"
                    label="Archive"
                    icon={<Icon name="archive" />}
                    leaves
                  />
                  <SwipeAction
                    value="delete"
                    label="Delete"
                    icon={<Icon name="trash-2" />}
                    tone="danger"
                    leaves
                  />
                </>
              }
            >
              {message.from}
            </Item>
          </SwipeListItem>
        ))}
      </SwipeList>
      <ToastRegion ref={notices} stack />
    </div>
  );
}
