import { Tabs } from '@forma-ui/react';

export default function Example() {
  return (
    <Tabs
      label="Issue settings"
      data-appearance="underline"
      orientation="horizontal"
      defaultValue="audience"
      items={[
        { value: 'audience', label: 'Audience', content: 'Visible to everyone in the workspace.' },
        { value: 'access', label: 'Access', content: 'Only invited members can edit this issue.' },
        { value: 'history', label: 'History', content: 'The last revision was saved yesterday.' },
      ]}
    />
  );
}
