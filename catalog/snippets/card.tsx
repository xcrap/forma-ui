import {
  Badge,
  Card,
  CardBody,
  CardFooter,
  CardTitle,
  Cluster,
  Description,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <img
        data-part="cover"
        src="/examples/html/art/sunset.webp"
        alt="An orange sky over the sea, just after sunset"
      />
      <CardBody>
        <CardTitle>Working the black sand</CardTitle>
        <Description>The last week of the harvest on Pico.</Description>
      </CardBody>
      <CardFooter>
        <Cluster align="between">
          <Badge variant="success" dot>
            Published
          </Badge>
          <a href="/examples/html/#story-sunset">View story →</a>
        </Cluster>
      </CardFooter>
    </Card>
  );
}
