import { Accordion, Card, CardBody, CardHeader, CardTitle, Description } from '@forma-ui/react';

export default function Example() {
  return (
    <Card data-layout="panel">
      <CardHeader>
        <CardTitle>Editorial guidelines</CardTitle>
        <Description>Preparation notes for contributors.</Description>
      </CardHeader>
      <CardBody>
        <Accordion
          exclusive
          defaultValue="credits"
          items={[
            {
              value: 'credits',
              title: 'Image credits',
              content: 'Include the photographer’s name and the image license in every caption.',
            },
            {
              value: 'dates',
              title: 'Publication dates',
              content: 'Use the local time of the reported event.',
            },
            {
              value: 'submissions',
              title: 'Submissions',
              content: 'Send a headline, a short synopsis and one cover photograph.',
            },
          ]}
        />
      </CardBody>
    </Card>
  );
}
