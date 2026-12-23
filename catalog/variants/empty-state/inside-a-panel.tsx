import { Card, CardBody, CardHeader, CardTitle, EmptyState, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardHeader>
        <CardTitle>Photographers on this story</CardTitle>
      </CardHeader>
      <CardBody>
        <EmptyState
          size="sm"
          surface="dashed"
          icon={<Icon name="user" />}
          level={4}
          title="Nobody assigned yet"
          description="Photographers see the brief as soon as you add them."
          actions={<a href="/examples/html/">Choose a photographer</a>}
        />
      </CardBody>
    </Card>
  );
}
