import {
  Button,
  Card,
  CardBody,
  CardTitle,
  Cluster,
  Description,
  Dialog,
  DialogClose,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Card data-layout="panel">
      <CardBody>
        <Cluster align="between">
          <div>
            <CardTitle>Publication checklist</CardTitle>
            <Description>Review the final checks for this story.</Description>
          </div>
          <Dialog
            title="Before publishing"
            trigger="View checklist"
            triggerProps={{ variant: 'secondary' }}
          >
            <p>Confirm the headline, image credit and local publication time.</p>
            <DialogClose>Done</DialogClose>
          </Dialog>
        </Cluster>
      </CardBody>
    </Card>
  );
}
