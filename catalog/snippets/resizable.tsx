import type { CSSProperties } from 'react';
import { Avatar, Heading, Profile, Resizable, Stack, Text, Tree } from '@forma-ui/react';

const story = '/examples/html/?story=';
const notes = [
  { by: 'Rui Melo', initials: 'RM', at: '09:12', text: 'Can the red hull stay in the crop?' },
  { by: 'Ana Freitas', initials: 'AF', at: '09:40', text: 'It does now. The mast is clear too.' },
  { by: 'Marta Rocha', initials: 'MR', at: '10:05', text: 'High water moved to 12:31. Changed.' },
];

export default function Example() {
  return (
    <Resizable
      id="editorial-desk"
      variant="framed"
      style={{ '--fui-resizable-height': '27rem' } as CSSProperties}
      panels={[
        {
          value: 'stories',
          label: 'Stories',
          defaultSize: 28,
          min: 22,
          collapsible: true,
          content: (
            <Stack style={{ gap: '0.5rem', padding: '1rem 0.5rem' }}>
              <strong style={{ paddingInline: '0.5rem' }}>Issue 12</strong>
              <Tree
                id="desk-stories"
                size="sm"
                label="Stories"
                defaultExpanded={['review', 'approved']}
                defaultSelected="tides"
                items={[
                  {
                    value: 'review',
                    label: 'In review',
                    items: [
                      { value: 'sand', label: 'Working the black sand', href: story + 'sand' },
                      { value: 'tides', label: 'Tide tables', href: story + 'tides' },
                      { value: 'map', label: 'A walking map', href: story + 'map' },
                    ],
                  },
                  {
                    value: 'approved',
                    label: 'Approved',
                    items: [
                      { value: 'cliff', label: 'Voices from the cliff', href: story + 'cliff' },
                      { value: 'ferry', label: 'The last ferry', href: story + 'ferry' },
                    ],
                  },
                ]}
              />
            </Stack>
          ),
        },
        {
          value: 'proof',
          label: 'Proof',
          min: 30,
          content: (
            <article>
              <img
                src="/examples/html/art/harbour.webp"
                alt="Yachts moored along the painted pier in Horta"
                width={560}
                height={420}
                style={{
                  display: 'block',
                  inlineSize: '100%',
                  blockSize: 'auto',
                  aspectRatio: '2 / 1',
                  objectFit: 'cover',
                }}
              />
              <Stack style={{ gap: '0.5rem', padding: '1rem' }}>
                <Heading level={3} size="sm">
                  Tide tables from the harbor
                </Heading>
                <Text size="sm">
                  The harbor master writes the first line before six. By the time the ferry turns,
                  the board has been read by everyone who needs it.
                </Text>
                <Text size="sm">
                  Low water comes at 06:12 and high water at 12:31. At noon somebody wipes the board
                  with a wet sleeve, and the afternoon starts again in white chalk.
                </Text>
              </Stack>
            </article>
          ),
        },
        {
          value: 'notes',
          label: 'Notes',
          defaultSize: 28,
          min: 22,
          collapsible: true,
          content: (
            <Stack style={{ gap: '1.25rem', padding: '1rem' }}>
              <strong>Notes</strong>
              {notes.map(({ by, initials, at, text }) => (
                <Stack key={by} style={{ gap: '0.375rem' }}>
                  <Profile name={by} detail={at} avatar={<Avatar size="sm">{initials}</Avatar>} />
                  <Text size="sm">{text}</Text>
                </Stack>
              ))}
            </Stack>
          ),
        },
      ]}
    />
  );
}
