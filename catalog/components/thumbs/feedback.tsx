import type { ReactNode } from 'react';
import {
  Badge,
  Banner,
  Button,
  Callout,
  Cluster,
  EmptyState,
  FormField,
  Icon,
  Input,
  Progress,
  Skeleton,
} from '@forma-ui/react';
import { Returning } from './live';

/* Dialogs, tips and messages stand open on the sheet, in the markup that the component writes. */
export const feedback = {
  badge: (
    <Cluster className="specimen-badges">
      <Badge variant="success" dot>
        Published
      </Badge>
      <Badge variant="warning" dot>
        In review
      </Badge>
      <Badge dot>Draft</Badge>
    </Cluster>
  ),
  toast: (
    <Returning>
      {(leave) => (
        <div data-ui="toast" data-tone="success">
          <Icon name="circle-check" />
          <div data-part="content">Story archived</div>
          <button type="button" data-part="action" onClick={leave}>
            Undo
          </button>
          <button type="button" data-part="dismiss" aria-label="Dismiss" onClick={leave}>
            <Icon name="x" />
          </button>
        </div>
      )}
    </Returning>
  ),
  tooltip: (
    <div className="specimen-open">
      <span data-ui="tooltip">
        <span role="tooltip" data-open="">
          Edit introduction
        </span>
      </span>
      <Button variant="secondary" iconOnly aria-label="Edit introduction">
        <Icon name="pencil" />
      </Button>
    </div>
  ),
  callout: (
    <Callout tone="warning" heading="Review closes today" icon={<Icon name="clock" />}>
      Two drafts still need a second read before six.
    </Callout>
  ),
  banner: (
    <Banner tone="info" label="New issue" icon={<Icon name="megaphone" />} dismissible>
      Issue 12 is out: fourteen stories from three islands.
    </Banner>
  ),
  dialog: (
    <Returning>
      {(leave) => (
        <dialog open data-ui="dialog" data-size="sm" aria-label="Rename the story">
          <h1>Rename the story</h1>
          <FormField label="Title">
            <Input defaultValue="Tide tables" autoComplete="off" />
          </FormField>
          <div data-part="footer">
            <Button variant="secondary" onClick={leave}>
              Cancel
            </Button>
            <Button onClick={leave}>Rename</Button>
          </div>
        </dialog>
      )}
    </Returning>
  ),
  'alert-dialog': (
    <Returning>
      {(leave) => (
        <div data-ui="alert-dialog">
          <dialog open data-ui="dialog" data-tone="danger" aria-label="Delete this draft?">
            <span data-part="icon" aria-hidden="true">
              <Icon name="trash-2" />
            </span>
            <h1>Delete this draft?</h1>
            <p data-part="description">Its nine photographs go with it.</p>
            <div data-part="footer">
              <Button variant="secondary" data-part="cancel" onClick={leave}>
                Keep it
              </Button>
              <Button variant="danger" data-part="confirm" onClick={leave}>
                Delete
              </Button>
            </div>
          </dialog>
        </div>
      )}
    </Returning>
  ),
  'empty-state': (
    <EmptyState
      size="sm"
      title="No proofs yet"
      description="They appear here when a story leaves review."
      actions={<Button size="sm">Send a story</Button>}
    />
  ),
  progress: (
    <div className="specimen-progress">
      <span>
        Uploading <span>7 of 10</span>
      </span>
      <Progress max={10} value={7} aria-label="Photographs uploaded" />
    </div>
  ),
  skeleton: (
    <div className="specimen-loading">
      <Skeleton shape="avatar" />
      <div>
        <Skeleton />
        <Skeleton />
        <Skeleton />
      </div>
    </div>
  ),
} satisfies Record<string, ReactNode>;
