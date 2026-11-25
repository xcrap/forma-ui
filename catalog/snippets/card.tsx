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
    <Card data-layout="panel">
      <img
        data-part="cover"
        src="/examples/html/art/vineyard.webp"
        alt="Vineyards formed by volcanic stone walls in Pico"
      />
      <CardBody>
        <CardTitle>Working the black sand</CardTitle>
        <Description>A visit to the vineyards of Pico.</Description>
      </CardBody>
      <CardFooter>
        <Cluster align="between">
          <Badge variant="success" data-dot="">
            Published
          </Badge>
          <a href="/examples/html/#story-vineyard">View story →</a>
        </Cluster>
      </CardFooter>
    </Card>
  );
}
