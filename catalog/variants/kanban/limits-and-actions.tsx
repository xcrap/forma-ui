'use client';
import { useState } from 'react';
import { Badge, Button, Icon, Kanban, type KanbanCard } from '@forma-ui/react';

const stories: KanbanCard[] = [
  { id: 'sand', title: 'Working the black sand', lane: 'writing', meta: 'Ana Freitas' },
  {
    id: 'tides',
    title: 'Tide tables',
    lane: 'review',
    meta: (
      <Badge dot tone="danger">
        Due today
      </Badge>
    ),
  },
  { id: 'map', title: 'A walking map of Pico', lane: 'review', meta: 'João Costa' },
  { id: 'bread', title: 'Bread for the whole street', lane: 'review', meta: 'Rui Melo' },
];

export default function Example() {
  const [cards, setCards] = useState(stories);
  return (
    <Kanban
      label="Stories of the June issue"
      reorderable
      cards={cards}
      onCardsChange={setCards}
      onAddCard={(lane) =>
        setCards([...cards, { id: 'new-' + cards.length, title: 'Untitled story', lane }])
      }
      lanes={[
        { id: 'writing', title: 'Writing', tone: 'info' },
        {
          id: 'review',
          title: 'In review',
          tone: 'warning',
          limit: 2,
          actions: (
            <Button size="sm" variant="ghost" iconOnly aria-label="More for In review">
              <Icon name="ellipsis" />
            </Button>
          ),
        },
        { id: 'ready', title: 'Ready', tone: 'success' },
      ]}
    />
  );
}
