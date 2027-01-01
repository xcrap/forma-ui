import type { ReactNode } from 'react';
import {
  Badge,
  Banner,
  Button,
  Callout,
  Card,
  CardBody,
  Cluster,
  EmptyState,
  FormField,
  Icon,
  Input,
  LiveActivity,
  LiveActivityItem,
  Progress,
  Skeleton,
  Timer,
  WorkSteps,
} from 'formafui/react';

/* Dialogs, tips and messages stand open in the markup that the component writes. */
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
    <div data-fui="toast" data-tone="success">
      <Icon name="circle-check" />
      <div data-part="content">Story archived</div>
      <button type="button" data-part="action">
        Undo
      </button>
      <button type="button" data-part="dismiss" aria-label="Dismiss">
        <Icon name="x" />
      </button>
    </div>
  ),
  tooltip: (
    <div className="specimen-open" data-centered="">
      <span data-fui="tooltip">
        <span role="tooltip" data-open="">
          Edit introduction
        </span>
      </span>
      <Button variant="secondary" iconOnly aria-label="Edit introduction">
        <Icon name="pencil" />
      </Button>
    </div>
  ),
  'work-steps': (
    <WorkSteps
      state="working"
      steps={[
        { id: 'read', label: 'Read the invoices', state: 'done' },
        { id: 'march', label: 'Compared them with March', state: 'done' },
        { id: 'bank', label: 'Looking in the bank account', state: 'working' },
      ]}
    />
  ),
  callout: (
    <Callout tone="warning" heading="Review closes today" icon={<Icon name="clock" />}>
      Two drafts still need a second read before six.
    </Callout>
  ),
  banner: (
    <Banner tone="info" label="New issue" icon={<Icon name="megaphone" />} dismissible>
      Issue 12 is out today.
    </Banner>
  ),
  dialog: (
    <dialog open data-fui="dialog" data-size="sm" aria-label="Rename the story">
      <h1>Rename the story</h1>
      <FormField label="Title">
        <Input defaultValue="Tide tables" autoComplete="off" />
      </FormField>
      <div data-part="footer">
        <Button variant="secondary">Cancel</Button>
        <Button>Rename</Button>
      </div>
    </dialog>
  ),
  'alert-dialog': (
    <div data-fui="alert-dialog">
      <dialog open data-fui="dialog" data-tone="danger" aria-label="Delete this draft?">
        <span data-part="icon" aria-hidden="true">
          <Icon name="trash-2" />
        </span>
        <h1>Delete this draft?</h1>
        <p data-part="description">Its nine photographs go with it.</p>
        <div data-part="footer">
          <Button variant="secondary" data-part="cancel">
            Keep it
          </Button>
          <Button variant="danger" data-part="confirm">
            Delete
          </Button>
        </div>
      </dialog>
    </div>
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
    <Card layout="panel">
      <CardBody className="specimen-loading">
        <Skeleton shape="avatar" animation="static" />
        <div>
          <Skeleton animation="static" />
          <Skeleton animation="static" />
          <Skeleton animation="static" />
        </div>
      </CardBody>
    </Card>
  ),
  'live-activity': (
    <LiveActivity aria-label="Going on">
      <LiveActivityItem
        leading={<Progress layout="ring" value={0.64} aria-label="Photos added" />}
        label="Adding 18 photos"
        value="64%"
      />
    </LiveActivity>
  ),
  timer: <Timer label="Focus" duration={600} left={400} size="sm" />,
} satisfies Record<string, ReactNode>;
