import type { ReactNode } from 'react';
import {
  Avatar,
  Banner,
  Button,
  Card,
  CardBody,
  CardTitle,
  Cluster,
  Compare,
  Description,
  EmptyState,
  Icon,
  Kbd,
  Profile,
} from '@forma-ui/react';
import harbour from '../../../examples/html/art/harbour.webp';

export const surfacesThumbs = {
  'alert-dialog': (
    <Card layout="panel">
      <CardBody>
        <CardTitle>Delete this draft?</CardTitle>
        <Description>Its photographs go with it.</Description>
        <Cluster align="end" className="thumb-actions">
          <Button size="sm" variant="secondary">
            Keep
          </Button>
          <Button size="sm" variant="danger">
            Delete
          </Button>
        </Cluster>
      </CardBody>
    </Card>
  ),
  'hover-card': (
    <span data-ui="hover-card">
      <span data-part="surface" data-open="">
        <Profile
          avatar={<Avatar tone="ochre">LM</Avatar>}
          name="Leonor Melo"
          detail="Photo editor, Horta"
        />
        <span data-part="meta">
          <span>
            <strong>48</strong> stories
          </span>
          <span>
            <strong>312</strong> photographs
          </span>
        </span>
      </span>
    </span>
  ),
  banner: (
    <div style={{ inlineSize: '15rem' }}>
      <Banner tone="info" label="Miniature" icon={<Icon name="megaphone" />} dismissible>
        Issue 12 is out.
      </Banner>
    </div>
  ),
  'empty-state': <EmptyState size="sm" title="No proofs yet" description="They appear here." />,
  compare: (
    <Compare
      before={
        <img src={harbour} alt="" style={{ aspectRatio: '16 / 9', filter: 'grayscale(1)' }} />
      }
      after={<img src={harbour} alt="" style={{ aspectRatio: '16 / 9' }} />}
      beforeLabel="Proof"
      afterLabel="Print"
    />
  ),
  kbd: (
    <span>
      <Kbd size="lg" keys={['command', 'K']} />
    </span>
  ),
} satisfies Record<string, ReactNode>;
