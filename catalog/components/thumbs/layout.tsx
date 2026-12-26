import type { ReactNode } from 'react';
import {
  Accordion,
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardTitle,
  Checkbox,
  Cluster,
  Description,
  Heading,
  PageHeader,
  Resizable,
  Separator,
  Stack,
  Text,
} from 'formafui/react';
import sunset from '../../../examples/html/art/sunset.webp';

export const layout = {
  accordion: (
    <Accordion
      exclusive
      defaultValue="credits"
      items={[
        {
          value: 'credits',
          title: 'Image credits',
          content: 'Name the photographer and the license.',
        },
        {
          value: 'dates',
          title: 'Publication dates',
          content: 'Give the day the story first appeared.',
        },
        {
          value: 'rights',
          title: 'Translation rights',
          content: 'Ask the writer before you translate.',
        },
      ]}
    />
  ),
  card: (
    <Card layout="panel">
      <CardBody>
        <CardTitle>Harbor notes</CardTitle>
        <Description>A field guide to the working waterfront.</Description>
      </CardBody>
      <CardFooter>
        <Cluster align="between">
          <Badge appearance="frameless" variant="success" dot>
            Published
          </Badge>
          <a href="/components/card/">Read it</a>
        </Cluster>
      </CardFooter>
    </Card>
  ),
  popover: (
    <div data-fui="popover" className="specimen-open">
      <Button variant="secondary" aria-expanded>
        Reading settings
      </Button>
      <div data-part="surface" data-open="">
        <div className="specimen-choices">
          <label>
            <Checkbox defaultChecked /> Captions
          </label>
          <label>
            <Checkbox /> Author notes
          </label>
        </div>
      </div>
    </div>
  ),
  resizable: (
    <Resizable
      variant="framed"
      stack="never"
      className="specimen-panes"
      panels={[
        {
          label: 'Stories',
          defaultSize: 36,
          min: 24,
          content: (
            <Stack className="specimen-pane">
              <strong>Issue 12</strong>
              <Text size="sm">Black sand</Text>
              <Text size="sm">Tide tables</Text>
              <Text size="sm">The last ferry</Text>
              <Text size="sm">Corvo</Text>
            </Stack>
          ),
        },
        {
          label: 'Proof',
          min: 36,
          content: (
            <>
              <img src={sunset} alt="" width={560} height={340} loading="lazy" />
              <Stack className="specimen-pane">
                <Heading level={4} size="sm">
                  Working the black sand
                </Heading>
                <Text size="sm">The vines grow in walled plots, out of the wind.</Text>
              </Stack>
            </>
          ),
        },
      ]}
    />
  ),
  heading: (
    <Heading level={4} size="xl">
      Field notes
    </Heading>
  ),
  'page-header': (
    <PageHeader
      level={2}
      title="Stories"
      count={48}
      description="For the June issue"
      actions={<Button>New story</Button>}
    />
  ),
  separator: (
    <Stack>
      <Text>Edition notes</Text>
      <Separator />
      <Text tone="muted">Volume 4, Atlantic</Text>
    </Stack>
  ),
  text: (
    <Text>
      The caldera fills with cloud by noon, so walkers <a href="/components/text/">start early</a>{' '}
      and take their lunch up on the rim.
    </Text>
  ),
} satisfies Record<string, ReactNode>;
