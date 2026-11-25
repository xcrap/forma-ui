import { Accordion } from '@forma-ui/react';

export default function Example() {
  return (
    <Accordion
      items={[
        {
          value: 'print',
          title: 'Print edition',
          content: 'Download the press-ready PDF once the issue is approved.',
        },
        {
          value: 'web',
          title: 'Web edition',
          content: 'Publish web stories independently of the printed issue.',
        },
      ]}
    />
  );
}
