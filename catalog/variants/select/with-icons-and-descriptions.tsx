import { SelectMenu } from '@forma-ui/react';

export default function Example() {
  return (
    <SelectMenu
      label="Delivery method"
      name="delivery"
      placeholder="Choose a method…"
      defaultValue="email"
      options={[
        {
          label: 'Email',
          value: 'email',
          description: 'Daily digest at 08:00.',
          icon: 'mail',
          keywords: 'inbox',
        },
        {
          label: 'Push',
          value: 'push',
          description: 'An alert as soon as a story is ready.',
          icon: 'bell',
          keywords: 'notification',
        },
        {
          label: 'Workspace',
          value: 'workspace',
          description: 'Keep updates in the activity feed.',
          icon: 'layers',
          keywords: 'journal',
        },
      ]}
    />
  );
}
