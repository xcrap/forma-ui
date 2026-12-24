import { Card, CardBody, CardFooter, CardTitle, Description } from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <img data-part="cover" src="/examples/html/art/horizon.webp" alt="The sea at first light" />
      <CardBody>
        <CardTitle>Harbor notes</CardTitle>
        <Description>A field guide to the working waterfront.</Description>
      </CardBody>
      <CardFooter>
        <a href="/examples/html/">Open journal →</a>
      </CardFooter>
    </Card>
  );
}
