import type { CSSProperties, ReactNode } from 'react';
import {
  ActionBar,
  Button,
  ButtonGroup,
  Cluster,
  CommandPalette,
  Icon,
  Toggle,
} from 'formafui/react';

/* Menus stand open and a button is half held, in the markup that the component writes. */
export const actions = {
  button: (
    <Cluster>
      <Button>Publish</Button>
      <Button variant="secondary">Save draft</Button>
    </Cluster>
  ),
  'button-group': (
    <ButtonGroup label="Publish">
      <Button>Publish</Button>
      <Button iconOnly aria-label="More ways to publish">
        <Icon name="chevron-down" />
      </Button>
    </ButtonGroup>
  ),
  'hold-button': (
    <button type="button" data-fui="hold-button" data-tone="danger" data-state="holding">
      <span data-part="plate" />
      <span data-part="words">
        <span data-part="line" data-when="holding">
          Hold to delete
        </span>
      </span>
      <span data-part="fill" style={{ '--_level': 0.62 } as CSSProperties}>
        <span data-part="words">
          <span data-part="line" data-when="holding">
            Hold to delete
          </span>
        </span>
      </span>
    </button>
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
      ]}
    />
  ),
  'action-bar': (
    <ActionBar aria-label="Unsaved changes" message="2 changes">
      <Button size="sm" variant="ghost">
        Discard
      </Button>
      <Button size="sm">Save</Button>
    </ActionBar>
  ),
  dropdown: (
    <div data-fui="dropdown" className="specimen-open">
      <Button variant="secondary" aria-haspopup="menu" aria-expanded>
        Published
      </Button>
      <div data-part="panel" role="menu" aria-label="Stories" data-open="">
        {['Published', 'Drafts', 'Scheduled'].map((name, index) => (
          <button key={name} type="button" role="menuitemradio" aria-checked={index === 0}>
            {name}
          </button>
        ))}
      </div>
    </div>
  ),
  context: (
    <div data-fui="context">
      <div data-part="surface" role="menu" aria-label="Story" data-open="">
        <button type="button" role="menuitem">
          Rename <kbd data-part="shortcut">F2</kbd>
        </button>
        <button type="button" role="menuitem">
          Duplicate <kbd data-part="shortcut">⌘D</kbd>
        </button>
        <div role="separator" />
        <button type="button" role="menuitem" data-tone="danger">
          Delete <kbd data-part="shortcut">⌫</kbd>
        </button>
      </div>
    </div>
  ),
} satisfies Record<string, ReactNode>;
