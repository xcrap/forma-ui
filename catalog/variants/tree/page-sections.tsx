import { Tree } from '@forma-ui/react';

const guide = '/examples/html/?guide=';

export default function Example() {
  return (
    <Tree
      id="guide-sections"
      label="Style guide sections"
      defaultExpanded={['writing', 'names']}
      defaultSelected="names"
      items={[
        {
          value: 'writing',
          label: 'Writing',
          href: guide + 'writing',
          items: [
            { value: 'voice', label: 'Voice', href: guide + 'voice' },
            {
              value: 'names',
              label: 'Place names',
              href: guide + 'names',
              items: [
                { value: 'islands', label: 'Islands', href: guide + 'islands' },
                { value: 'bays', label: 'Bays and headlands', href: guide + 'bays' },
              ],
            },
            { value: 'dates', label: 'Dates and tides', href: guide + 'dates' },
          ],
        },
        {
          value: 'pictures',
          label: 'Pictures',
          href: guide + 'pictures',
          items: [
            { value: 'captions', label: 'Captions', href: guide + 'captions' },
            { value: 'credits', label: 'Credits', href: guide + 'credits' },
          ],
        },
      ]}
    />
  );
}
