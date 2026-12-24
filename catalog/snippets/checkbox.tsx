import { CheckboxGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <CheckboxGroup
      legend="Email notifications"
      selectAll="All optional updates"
      name="updates"
      defaultValue={['reviews', 'security']}
      options={[
        {
          value: 'reviews',
          label: 'Review requests',
          description: 'When a teammate sends you a draft.',
        },
        {
          value: 'publication',
          label: 'Publication updates',
          description: 'When a scheduled story goes live.',
        },
        {
          value: 'security',
          label: 'Security notices',
          description: 'Required for everyone in this workspace.',
          disabled: true,
        },
      ]}
    />
  );
}
