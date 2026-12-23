import { Card, CardBody, CardTitle, Description, Separator, Cluster, Badge } from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardBody>
        <CardTitle>Publication details</CardTitle>
        <Description>The Island Journal · Field notes</Description>
        <Separator />
        <Cluster align="between">
          <span>Editorial review</span>
          <Badge dot variant="success">
            Complete
          </Badge>
        </Cluster>
      </CardBody>
    </Card>
  );
}
