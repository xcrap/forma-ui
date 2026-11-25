import { Badge, Card, CardBody, CardTitle, Cluster, Description, Dropdown } from '@forma-ui/react';

export default function Example() {
  return (
    <Card data-layout="panel">
      <CardBody>
        <Cluster align="between">
          <div>
            <CardTitle>Editorial desk</CardTitle>
            <Description>Browse stories by publication status.</Description>
          </div>
          <Dropdown label="Browse articles" triggerProps={{ variant: 'secondary' }}>
            <a href="/examples/html/?status=published">Published stories</a>
            <a href="/examples/html/?status=draft">Draft stories</a>
          </Dropdown>
        </Cluster>
      </CardBody>
    </Card>
  );
}
