import { Banner, Button, Cluster, Icon, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack>
      <div data-part="page-top">
        <Banner tone="warning" label="Maintenance" icon={<Icon name="clock" />}>
          The archive is read only tonight from 22:00 to 23:00.
        </Banner>
        <Cluster align="between">
          <strong>Photo archive</strong>
          <Button size="sm" variant="secondary">
            Upload photographs
          </Button>
        </Cluster>
      </div>
      <div data-part="page-top">
        <Banner
          tone="danger"
          label="Connection"
          icon={<Icon name="circle-alert" />}
          heading="You are offline."
          action={
            <Button size="sm" variant="secondary">
              Try again
            </Button>
          }
        >
          Your edits stay on this device until the connection is back.
        </Banner>
        <Cluster align="between">
          <strong>Working the black sand</strong>
          <Button size="sm" variant="secondary">
            Preview
          </Button>
        </Cluster>
      </div>
      <div data-part="page-top">
        <Banner tone="success" label="Print run" icon={<Icon name="circle-check" />}>
          The printer has received all 96 pages.
        </Banner>
        <Cluster align="between">
          <strong>Issue 12</strong>
          <Button size="sm" variant="secondary">
            Open the proofs
          </Button>
        </Cluster>
      </div>
    </Stack>
  );
}
