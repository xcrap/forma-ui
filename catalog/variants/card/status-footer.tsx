import { Badge, Card, CardBody, CardFooter, CardTitle, Description } from '@forma-ui/react';

export default function Example() {
  return (
    <Card data-layout="panel">
      <CardBody>
        <CardTitle>Harbour notes</CardTitle>
        <Description>A field guide to the working waterfront.</Description>
      </CardBody>
      <CardFooter>
        <Badge variant="success" data-dot="">
          Published
        </Badge>
      </CardFooter>
    </Card>
  );
}
