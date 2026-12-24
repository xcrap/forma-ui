import { useState, type CSSProperties } from 'react';
import { Avatar, Button, Cluster, Profile, Resizable, Stack, Text } from '@forma-ui/react';

export default function Example() {
  const [closed, setClosed] = useState(false);
  return (
    <Resizable
      id="story-notes"
      variant="framed"
      style={{ '--fui-resizable-height': '15rem' } as CSSProperties}
      panels={[
        {
          value: 'story',
          label: 'Story',
          min: 40,
          content: (
            <Stack style={{ gap: '0.75rem', padding: '0.75rem 1rem 1rem' }}>
              <Cluster align="between">
                <strong>Working the black sand</strong>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-expanded={!closed}
                  aria-controls="story-notes-panel-notes"
                  onClick={() => setClosed(!closed)}
                >
                  Notes
                </Button>
              </Cluster>
              <Text size="sm">
                On Pico the vines grow in cracks in the lava. Low walls of black stone keep the salt
                wind out and give back at night the heat they took in by day.
              </Text>
              <Text size="sm">
                The harvest starts in the last days of August, before the sun reaches the harbor
                wall. By nine the stone is already too warm to sit on.
              </Text>
            </Stack>
          ),
        },
        {
          value: 'notes',
          label: 'Notes',
          defaultSize: 34,
          min: 24,
          collapsible: true,
          collapsed: closed,
          onCollapsedChange: setClosed,
          content: (
            <Stack style={{ gap: '1.25rem', padding: '1rem' }}>
              <Stack style={{ gap: '0.375rem' }}>
                <Profile name="Leonor Melo" detail="08:50" avatar={<Avatar size="sm">LM</Avatar>} />
                <Text size="sm">Ask Rui for a wider crop, with the wall at both edges.</Text>
              </Stack>
              <Stack style={{ gap: '0.375rem' }}>
                <Profile name="Rui Melo" detail="09:12" avatar={<Avatar size="sm">RM</Avatar>} />
                <Text size="sm">Sent. The second frame has more sky.</Text>
              </Stack>
            </Stack>
          ),
        },
      ]}
    />
  );
}
