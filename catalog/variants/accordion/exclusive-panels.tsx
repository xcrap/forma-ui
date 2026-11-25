import { Accordion } from '@forma-ui/react';

export default function Example() {
  return (
    <Accordion
      exclusive
      data-indicator-position="trailing"
      defaultValue="delivery"
      items={[
        {
          value: 'delivery',
          title: 'Delivery times',
          content: 'Digital editions arrive as soon as the issue is published.',
        },
        {
          value: 'returns',
          title: 'Back issues',
          content: 'Every edition is available in the archive.',
        },
      ]}
    />
  );
}
