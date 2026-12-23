import { AlertDialog, Card, CardBody, CardTitle, Cluster, Description } from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardBody>
        <Cluster align="between">
          <div>
            <CardTitle>Harbor notes</CardTitle>
            <Description>Draft, last edited by Leonor.</Description>
          </div>
          <AlertDialog
            id="delete-draft"
            tone="danger"
            trigger="Delete"
            triggerProps={{ variant: 'secondary', size: 'sm' }}
            title="Delete “Harbor notes”?"
            description="The draft, its nine photographs and every comment go with it. You cannot undo this."
            confirmLabel="Delete draft"
            cancelLabel="Keep draft"
          />
        </Cluster>
      </CardBody>
    </Card>
  );
}
