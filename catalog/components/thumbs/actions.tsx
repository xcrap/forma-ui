import type { ReactNode } from 'react';
import {
  ActionBar,
  Button,
  ButtonGroup,
  Cluster,
  CommandPalette,
  Icon,
  Toggle,
} from '@forma-ui/react';
import { OpenContextMenu, OpenDropdown, PublishGroupMenu } from './live';

export const actions = {
  button: (
    <Cluster>
      <Button>Publish</Button>
      <Button variant="secondary">Save draft</Button>
      <Button variant="ghost">Preview</Button>
    </Cluster>
  ),
  'button-group': (
    <ButtonGroup label="Publish">
      <Button>Publish</Button>
      <PublishGroupMenu />
    </ButtonGroup>
  ),
  toggle: (
    <Cluster>
      <Toggle defaultPressed aria-label="Bookmark">
        <Icon name="bookmark" size="sm" />
      </Toggle>
      <Toggle aria-label="Star">
        <Icon name="star" size="sm" />
      </Toggle>
      <Toggle aria-label="Notify">
        <Icon name="bell" size="sm" />
      </Toggle>
    </Cluster>
  ),
  command: (
    <CommandPalette
      inline
      label="Find a command"
      placeholder="Find a command…"
      items={[
        { value: 'draft', label: 'Start a new draft', icon: <Icon name="plus" />, shortcut: '⌘N' },
        { value: 'assign', label: 'Assign a reviewer', icon: <Icon name="user" /> },
        { value: 'archive', label: 'Open the archive', icon: <Icon name="archive" /> },
        { value: 'tides', label: 'Look up the tides', icon: <Icon name="activity" /> },
      ]}
    />
  ),
  'action-bar': (
    <ActionBar aria-label="Unsaved changes" message="2 unsaved changes">
      <Button size="sm" variant="ghost">
        Discard
      </Button>
      <Button size="sm">Save</Button>
    </ActionBar>
  ),
  dropdown: <OpenDropdown />,
  context: <OpenContextMenu />,
} satisfies Record<string, ReactNode>;
