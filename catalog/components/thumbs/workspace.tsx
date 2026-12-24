import type { CSSProperties, ReactNode } from 'react';
import {
  Heading,
  Icon,
  Item,
  Resizable,
  Sidebar,
  Stack,
  Stepper,
  Text,
  Tree,
} from '@forma-ui/react';

const nowhere = '#/overview';

export const workspaceThumbs = {
  sidebar: (
    <Sidebar
      label="Desk"
      variant="inset"
      current={nowhere}
      // The sheet is narrower than the shell's own breakpoint.
      style={
        {
          containerType: 'normal',
          blockSize: '18.5rem',
          borderRadius: 'var(--ui-radius-lg)',
          boxShadow: '0 0 0 1px var(--ui-border)',
          '--ui-sidebar-width': '12rem',
        } as CSSProperties
      }
      groups={[
        {
          items: [
            { label: 'Inbox', href: '#', icon: <Icon name="inbox" />, count: 3 },
            { label: 'Stories', href: nowhere, icon: <Icon name="file-text" /> },
            { label: 'Calendar', href: '#', icon: <Icon name="calendar" /> },
          ],
        },
        {
          label: 'Library',
          items: [
            { label: 'Photographs', href: '#', icon: <Icon name="image" /> },
            { label: 'Contributors', href: '#', icon: <Icon name="users" /> },
          ],
        },
      ]}
      bar={<strong>Stories</strong>}
    >
      <Stack style={{ gap: '0.25rem' }}>
        {[
          ['Working the black sand', 'Ana Freitas'],
          ['Tide tables from the harbor', 'Rui Melo'],
          ['A walking map of Flores', 'Marta Rocha'],
        ].map(([title, author]) => (
          <Item key={title} description={author}>
            {title}
          </Item>
        ))}
      </Stack>
    </Sidebar>
  ),
  tree: (
    <Tree
      size="sm"
      label="Issue 12"
      style={{ inlineSize: '100%' }}
      defaultExpanded={['stories']}
      defaultSelected="tides"
      items={[
        {
          value: 'stories',
          label: 'Stories',
          icon: <Icon name="folder" />,
          items: [
            { value: 'sand', label: 'Black sand', icon: <Icon name="file-text" /> },
            { value: 'tides', label: 'Tide tables', icon: <Icon name="file-text" /> },
          ],
        },
        { value: 'photos', label: 'Photographs', icon: <Icon name="folder" />, items: [] },
      ]}
    />
  ),
  resizable: (
    <Resizable
      variant="framed"
      stack="never"
      style={{ blockSize: '15rem' }}
      panels={[
        {
          label: 'Stories',
          defaultSize: 36,
          content: (
            <Stack style={{ gap: '0.75rem', padding: '1rem' }}>
              <strong>Issue 12</strong>
              <Text size="sm">Black sand</Text>
              <Text size="sm">Tide tables</Text>
              <Text size="sm">The last ferry</Text>
            </Stack>
          ),
        },
        {
          label: 'Proof',
          content: (
            <Stack style={{ gap: '0.5rem', padding: '1rem' }}>
              <Heading level={4} size="sm">
                Tide tables from the harbor
              </Heading>
              <Text size="sm">
                Low water comes at 10:05. At noon somebody wipes the board with a wet sleeve, and
                the afternoon starts again in white chalk.
              </Text>
            </Stack>
          ),
        },
      ]}
    />
  ),
  stepper: (
    <Stepper
      label="Publish"
      style={{ inlineSize: '100%' }}
      current="review"
      steps={[
        { value: 'write', label: 'Write' },
        { value: 'review', label: 'Review' },
        { value: 'publish', label: 'Publish' },
      ]}
    />
  ),
} satisfies Record<string, ReactNode>;
