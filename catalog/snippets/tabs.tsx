import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Cluster,
  Description,
  Stack,
  Tabs,
} from '@forma-ui/react';

export default function Example() {
  return (
    <Card data-layout="panel">
      <CardHeader>
        <CardTitle>Working the black sand</CardTitle>
        <Description>Story workspace · Field notes</Description>
      </CardHeader>
      <CardBody>
        <Tabs
          label="Article"
          items={[
            {
              value: 'details',
              label: 'Details',
              content: (
                <Cluster align="between">
                  <span>Publication status</span>
                  <Badge variant="success" data-dot="">
                    Published
                  </Badge>
                </Cluster>
              ),
            },
            {
              value: 'history',
              label: 'History',
              content: (
                <Stack>
                  <strong>Revision 2</strong>
                  <Description>Ana updated the cover photograph.</Description>
                </Stack>
              ),
            },
            {
              value: 'team',
              label: 'Team',
              content: (
                <Stack>
                  <strong>Ana Freitas</strong>
                  <Description>Section editor</Description>
                </Stack>
              ),
            },
          ]}
        />
      </CardBody>
    </Card>
  );
}
