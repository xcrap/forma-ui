import { Button, Cluster, Dropdown, Icon, Kbd, Tooltip } from '@forma-ui/react';

export default function Example() {
  return (
    <div data-part="page-top">
      <Cluster align="between">
        <Cluster role="group" aria-label="Story tools">
          <Tooltip
            id="bold-hint"
            content={
              <>
                Bold <Kbd keys={['command', 'B']} />
              </>
            }
          >
            <Button size="sm" variant="ghost" iconOnly aria-label="Bold">
              <Icon name="bold" />
            </Button>
          </Tooltip>
          <Tooltip
            id="italic-hint"
            content={
              <>
                Italic <Kbd keys={['command', 'I']} />
              </>
            }
          >
            <Button size="sm" variant="ghost" iconOnly aria-label="Italic">
              <Icon name="italic" />
            </Button>
          </Tooltip>
          <Tooltip
            id="comment-hint"
            content={
              <>
                Comment <Kbd keys={['option', 'command', 'M']} />
              </>
            }
          >
            <Button size="sm" variant="ghost" iconOnly aria-label="Comment">
              <Icon name="message-square" />
            </Button>
          </Tooltip>
          <Dropdown id="page-actions" label="Page" triggerProps={{ size: 'sm', variant: 'ghost' }}>
            <button type="button">
              <Icon name="copy" /> Duplicate <Kbd keys={['command', 'D']} />
            </button>
            <button type="button">
              <Icon name="link" /> Copy link <Kbd keys={['shift', 'command', 'C']} />
            </button>
            <button type="button">
              <Icon name="archive" /> Archive <Kbd keys={['command', 'backspace']} />
            </button>
          </Dropdown>
        </Cluster>
        <Cluster>
          <Button size="sm" variant="secondary">
            Preview <Kbd size="sm" keys="P" />
          </Button>
          <Button size="sm">
            Publish <Kbd size="sm" keys={['command', 'enter']} />
          </Button>
        </Cluster>
      </Cluster>
    </div>
  );
}
