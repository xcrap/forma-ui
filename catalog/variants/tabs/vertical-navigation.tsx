import { Tabs, Description } from '@forma-ui/react';

export default function Example() {
  return (
    <Tabs
      label="Workspace settings"
      orientation="vertical"
      items={[
        {
          value: 'general',
          label: 'General',
          content: (
            <div>
              <strong>General settings</strong>
              <Description>Journal name and home page.</Description>
            </div>
          ),
        },
        {
          value: 'team',
          label: 'Team',
          content: (
            <div>
              <strong>Editorial team</strong>
              <Description>Three contributors have access.</Description>
            </div>
          ),
        },
        {
          value: 'alerts',
          label: 'Alerts',
          content: (
            <div>
              <strong>Notifications</strong>
              <Description>Review requests are enabled.</Description>
            </div>
          ),
        },
      ]}
    />
  );
}
