import type { ReactNode } from 'react';
import {
  Accordion,
  Badge,
  Card,
  CardBody,
  CardFooter,
  CardTitle,
  Checkbox,
  Cluster,
  Description,
  Heading,
  Resizable,
  Separator,
  Stack,
  Text,
} from '@forma-ui/react';
import vineyard from '../../../examples/html/art/vineyard.webp';
import { page, Returning } from './live';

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
          <a href={page('card')}>Read it</a>
        </Cluster>
      </CardFooter>
    </Card>
  ),
  popover: (
    <Returning>
      {() => (
        <div data-ui="popover">
          <div data-part="surface" data-open="">
            <Stack>
              <strong>Reading settings</strong>
              <label>
                <Checkbox defaultChecked /> Captions
              </label>
              <label>
                <Checkbox /> Author notes
              </label>
            </Stack>
          </div>
        </div>
      )}
    </Returning>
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
              <Text size="sm">Corvo in a day</Text>
            </Stack>
          ),
        },
        {
          label: 'Proof',
          min: 36,
          content: (
            <>
              <img src={vineyard} alt="" width={560} height={340} loading="lazy" />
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
  separator: (
    <Stack>
      <Text>Edition notes</Text>
      <Separator />
      <Text tone="muted">Volume 4, Atlantic</Text>
    </Stack>
  ),
  text: (
    <Text>
      The caldera fills with cloud by noon, so walkers <a href={page('text')}>start early</a>. The
      path follows the rim for eight kilometers and drops to the village on the far side.
    </Text>
  ),
} satisfies Record<string, ReactNode>;
