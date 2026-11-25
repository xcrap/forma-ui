import { Card, CardBody, CardFooter, CardTitle, Description } from '@forma-ui/react';

export default function Example() {
  return (
    <Card data-layout="panel">
      <img data-part="cover" src="/examples/html/art/harbour.webp" alt="Boats in the harbour" />
      <CardBody>
        <CardTitle>Harbour notes</CardTitle>
        <Description>A field guide to the working waterfront.</Description>
      </CardBody>
      <CardFooter>
        <a href="/examples/html/">Open journal →</a>
      </CardFooter>
    </Card>
  );
}
