import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Cluster,
  Description,
  Icon,
  Progress,
  Stack,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel" fullWidth>
      <CardHeader
        actions={
          <Button variant="ghost" size="sm" iconOnly inset="end" aria-label="Print run options">
            <Icon name="ellipsis" />
          </Button>
        }
      >
        <CardTitle>Print run</CardTitle>
        <Description>Issue 12, closes on Friday</Description>
      </CardHeader>
      <CardBody>
        <Stack>
          <Progress label="Copies ordered" value={3200} max={4000} valueText="3,200 of 4,000" />
          <Cluster>
            <Button variant="ghost" size="sm" inset="start">
              Order more
            </Button>
          </Cluster>
        </Stack>
      </CardBody>
    </Card>
  );
}
