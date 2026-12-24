import type { CSSProperties, ReactNode } from 'react';
import {
  Avatar,
  Badge,
  Brand,
  Heading,
  Icon,
  Profile,
  Resizable,
  Sidebar,
  Stack,
  Stepper,
  Text,
  Tree,
  type TreeItem,
} from '@forma-ui/react';
import { choice, defineLab, unless, type Lab } from './model';

const desk = '/examples/html/?view=';

export const workspaceLabs = {
  sidebar: defineLab(
    [
      choice('Content', ['Flush', 'Inset']),
      choice('Sidebar', ['Open', 'Icon rail', 'Hidden']),
      choice('Section', ['Open', 'Closed']),
      choice('Extras', ['Count and badge', 'None']),
      choice('Footer', ['Profile', 'None']),
    ],
    ([content, sidebar, section, extras, footer]) => (
      <Sidebar
        id="lab-sidebar"
        label="Island Journal"
        variant={unless('Flush', content)}
        collapseMode={sidebar === 'Hidden' ? 'hide' : undefined}
        defaultCollapsed={sidebar !== 'Open'}
        current={desk + 'stories'}
        header={
          <Brand href={desk + 'home'} mark={<Icon name="layers" />}>
            Island Journal
          </Brand>
        }
        footer={
          footer === 'Profile' ? (
            <Profile name="Leonor Melo" detail="Photo editor" avatar={<Avatar>LM</Avatar>} />
          ) : undefined
        }
        groups={[
          {
            items: [
              {
                label: 'Inbox',
                href: desk + 'inbox',
                icon: <Icon name="inbox" />,
                badge: extras === 'None' ? undefined : <Badge variant="info">3 new</Badge>,
              },
              { label: 'Calendar', href: desk + 'calendar', icon: <Icon name="calendar" /> },
            ],
          },
          {
            label: 'Desk',
            items: [
              {
                label: 'Stories',
                href: desk + 'stories',
                icon: <Icon name="file-text" />,
                count: extras === 'None' ? undefined : 128,
              },
              {
                label: 'In review',
                icon: <Icon name="eye" />,
                defaultOpen: section === 'Open' ? true : undefined,
                items: [
                  { label: 'Fact check', href: desk + 'facts' },
                  { label: 'Copy edit', href: desk + 'copy' },
                ],
              },
              { label: 'Archive', href: desk + 'archive', icon: <Icon name="archive" /> },
            ],
          },
        ]}
        bar={<strong>Stories</strong>}
      >
        <Heading level={3} size="sm">
          Tide tables from the harbor
        </Heading>
        <Text size="sm" tone="muted">
          The harbor master writes the first line before six. Waiting for a photograph.
        </Text>
        <Text size="sm">
          <a href={desk + 'tides'}>Open the story</a>
        </Text>
      </Sidebar>
    ),
  ),
  tree: defineLab(
    [
      choice('Size', ['Medium', 'Small']),
      choice('Guides', ['Line', 'None']),
      choice('Icons', ['Shown', 'Hidden']),
      choice('Notes', ['Shown', 'Hidden']),
      choice('Rows', ['Items', 'Links']),
    ],
    ([size, guides, icons, notes, rows]) => {
      const link = (value: string) => (rows === 'Links' ? desk + value : undefined);
      const icon = (name: 'folder' | 'file-text' | 'image') =>
        icons === 'Shown' ? <Icon name={name} /> : undefined;
      const note = (text: string) => (notes === 'Shown' ? text : undefined);
      const items: TreeItem[] = [
        {
          value: 'stories',
          label: 'Stories',
          icon: icon('folder'),
          href: link('stories'),
          items: [
            {
              value: 'sand',
              label: 'Working the black sand',
              icon: icon('file-text'),
              meta: note('Live'),
              href: link('sand'),
            },
            {
              value: 'tides',
              label: 'Tide tables',
              icon: icon('file-text'),
              meta: note('Review'),
              href: link('tides'),
            },
          ],
        },
        {
          value: 'photographs',
          label: 'Photographs',
          icon: icon('folder'),
          href: link('photographs'),
          items: [
            {
              value: 'harbour',
              label: 'Harbor at first light',
              icon: icon('image'),
              meta: note('4.2 MB'),
              href: link('harbour'),
            },
          ],
        },
        { value: 'credits', label: 'Credits', icon: icon('file-text'), disabled: true },
      ];
      return (
        <Tree
          label="Issue 12"
          size={size === 'Small' ? 'sm' : undefined}
          guides={unless('Line', guides)}
          defaultExpanded={['stories']}
          defaultSelected="tides"
          items={items}
        />
      );
    },
  ),
  resizable: defineLab(
    [
      choice('Direction', ['Columns', 'Rows']),
      choice('Panels', ['Two', 'Three']),
      choice('First panel', ['Open', 'Collapsed']),
      choice('Frame', ['Framed', 'Plain']),
    ],
    ([direction, count, first, frame]) => {
      const pane = (heading: string, content: ReactNode) => (
        <Stack style={{ gap: '0.625rem', padding: '0.875rem 1rem' }}>
          <strong>{heading}</strong>
          {content}
        </Stack>
      );
      return (
        <Resizable
          id="lab-panels"
          orientation={direction === 'Rows' ? 'vertical' : undefined}
          variant={frame === 'Framed' ? 'framed' : undefined}
          style={{ '--ui-resizable-height': '20rem' } as CSSProperties}
          panels={[
            {
              label: 'Stories',
              defaultSize: 34,
              min: 24,
              collapsible: true,
              defaultCollapsed: first === 'Collapsed' ? true : undefined,
              content: pane(
                'Stories',
                <Tree
                  size="sm"
                  guides="none"
                  label="Stories"
                  defaultSelected="tides"
                  style={{ marginInline: '-0.5rem' }}
                  items={[
                    { value: 'sand', label: 'Black sand' },
                    { value: 'tides', label: 'Tide tables' },
                    { value: 'map', label: 'A walking map' },
                  ]}
                />,
              ),
            },
            {
              label: 'Proof',
              min: 24,
              content: pane(
                'Tide tables',
                <Text size="sm">
                  The harbor master writes the first line before six. By the time the ferry turns,
                  the board has been read by everyone who needs it.
                </Text>,
              ),
            },
            ...(count === 'Three'
              ? [
                  {
                    label: 'Notes',
                    min: 24,
                    content: pane(
                      'Notes',
                      <Text size="sm">High water moved to 12:31. Changed. Marta Rocha</Text>,
                    ),
                  },
                ]
              : []),
          ]}
        />
      );
    },
  ),
  stepper: defineLab(
    [
      choice('Direction', ['Horizontal', 'Vertical']),
      choice('Current step', ['Write', 'Review', 'Publish', 'All done'], 'Review'),
      choice('Descriptions', ['Shown', 'Hidden']),
      choice('Error', ['None', 'Illustrate']),
      choice('Steps', ['Text', 'Links']),
    ],
    ([direction, current, descriptions, error, kind]) => {
      const step = (value: string, label: string, description: string) => ({
        value,
        label,
        description: descriptions === 'Shown' ? description : undefined,
        href: kind === 'Links' ? desk + value : undefined,
      });
      return (
        <Stepper
          label="Publish a story"
          orientation={direction === 'Vertical' ? 'vertical' : undefined}
          current={current === 'All done' ? undefined : current.toLowerCase()}
          complete={current === 'All done' ? true : undefined}
          steps={[
            step('write', 'Write', 'Text and headline'),
            {
              ...step('illustrate', 'Illustrate', 'Photographs and credits'),
              state: error === 'Illustrate' ? 'error' : undefined,
            },
            step('review', 'Review', 'Facts and copy'),
            step('publish', 'Publish', 'Date and edition'),
          ]}
        />
      );
    },
  ),
} satisfies Record<string, Lab>;
