import { Badge, Card, CardBody, CardFooter, CardTitle, Description } from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardBody>
        <CardTitle>Harbour notes</CardTitle>
        <Description>A field guide to the working waterfront.</Description>
      </CardBody>
      <CardFooter>
        <Badge variant="success" dot>
          Published
        </Badge>
      </CardFooter>
    </Card>
  );
}
