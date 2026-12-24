import {
  Badge,
  Button,
  Card,
  CardBody,
  CardTitle,
  Cluster,
  Description,
  Stack,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardBody>
        <Stack>
          <Cluster align="between">
            <CardTitle>Pico, by the sea</CardTitle>
            <Badge tone="success">Published</Badge>
          </Cluster>
          <Description>Three days on foot, from the harbor to the lava coast.</Description>
          <Cluster align="end">
            <Button variant="ghost">Close</Button>
            <Button>Open story</Button>
          </Cluster>
        </Stack>
      </CardBody>
    </Card>
  );
}
