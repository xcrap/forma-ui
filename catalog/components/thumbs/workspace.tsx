import type { CSSProperties, ReactNode } from 'react';
import { Icon, Resizable, Sidebar, Stepper, Tree } from '@forma-ui/react';

const nowhere = '#/overview';

export const workspaceThumbs = {
  sidebar: (
    <Sidebar
      label="Desk"
      variant="inset"
      current={nowhere}
      // As a miniature the shell is narrower than its own breakpoint.
      style={
        {
          containerType: 'normal',
          blockSize: '9.5rem',
          borderRadius: 'var(--ui-radius-lg)',
          boxShadow: '0 0 0 1px var(--ui-border)',
          '--ui-sidebar-width': '8.5rem',
        } as CSSProperties
      }
      groups={[
        {
          items: [
            { label: 'Inbox', href: '#', icon: <Icon name="inbox" />, count: 3 },
            { label: 'Stories', href: nowhere, icon: <Icon name="file-text" /> },
            { label: 'Calendar', href: '#', icon: <Icon name="calendar" /> },
            { label: 'Library', href: '#', icon: <Icon name="image" /> },
          ],
        },
      ]}
      bar={<strong>Stories</strong>}
    />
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
      style={{ blockSize: '6.5rem' }}
      panels={[
        {
          label: 'Stories',
          defaultSize: 38,
          content: <div style={{ padding: '0.75rem' }}>Stories</div>,
        },
        { label: 'Preview', content: <div style={{ padding: '0.75rem' }}>Preview</div> },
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
