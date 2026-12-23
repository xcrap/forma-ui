import { Breadcrumbs, Heading, Sidebar, Text } from '@forma-ui/react';

const guide = '/examples/html/?guide=';

export default function Example() {
  return (
    <Sidebar
      id="style-guide"
      collapseMode="hide"
      label="Style guide"
      current={guide + 'place-names'}
      groups={[
        {
          label: 'Writing',
          items: [
            { label: 'Voice', href: guide + 'voice' },
            { label: 'Place names', href: guide + 'place-names' },
            { label: 'Dates and tides', href: guide + 'dates' },
          ],
        },
        {
          label: 'Pictures',
          items: [
            { label: 'Captions', href: guide + 'captions' },
            { label: 'Credits', href: guide + 'credits' },
            { label: 'Maps', href: guide + 'maps' },
          ],
        },
      ]}
      bar={
        <Breadcrumbs
          label="Guide page"
          items={[{ label: 'Style guide', href: guide + 'index' }, { label: 'Place names' }]}
        />
      }
    >
      <Heading level={3}>Place names</Heading>
      <Text tone="muted">
        Use the Portuguese name of an island, parish or bay, with its accents. Add the English name
        in brackets the first time it helps a visitor find the place on a map.
      </Text>
      <Text tone="muted">
        Write directions in lower case, unless they belong to the name.{' '}
        <a href="/examples/html/?guide=maps">See how maps treat them</a>
      </Text>
    </Sidebar>
  );
}
