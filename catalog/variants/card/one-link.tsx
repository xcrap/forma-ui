import { Card, CardBody, CardLink, CardTitle, Description } from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="media">
      <img
        data-part="cover"
        src="/examples/html/art/horizon.webp"
        alt=""
        width={560}
        height={420}
      />
      <CardBody>
        <CardTitle>
          <CardLink href="/examples/html/">Harbor notes</CardLink>
        </CardTitle>
        <Description>
          A week with the harbor master of Horta, who writes the first line before six.
        </Description>
      </CardBody>
    </Card>
  );
}
