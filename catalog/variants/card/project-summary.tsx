import {
  Card,
  CardHeader,
  CardBody,
  CardFooter,
  CardTitle,
  Cluster,
  Description,
  Badge,
  Progress,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Card data-layout="panel">
      <CardHeader>
        <Cluster align="between">
          <CardTitle>Spring edition</CardTitle>
          <Badge data-dot="" variant="info">
            In production
          </Badge>
        </Cluster>
      </CardHeader>
      <CardBody>
        <Progress aria-label="Edited stories" value={7} max={10} />
        <Description>7 of 10 stories edited</Description>
      </CardBody>
      <CardFooter>
        <a href="/examples/html/">Open editorial desk →</a>
      </CardFooter>
    </Card>
  );
}
