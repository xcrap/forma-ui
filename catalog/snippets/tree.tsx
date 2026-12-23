import { Icon, Tree } from '@forma-ui/react';

export default function Example() {
  return (
    <Tree
      id="issue-files"
      label="Issue files"
      defaultExpanded={['issue-12', 'stories']}
      defaultSelected="tides"
      items={[
        {
          value: 'issue-12',
          label: 'Issue 12, Atlantic',
          icon: <Icon name="folder" />,
          items: [
            {
              value: 'stories',
              label: 'Stories',
              icon: <Icon name="folder" />,
              items: [
                {
                  value: 'sand',
                  label: 'Working the black sand',
                  icon: <Icon name="file-text" />,
                  meta: '1,240 words',
                },
                {
                  value: 'tides',
                  label: 'Tide tables from the harbor',
                  icon: <Icon name="file-text" />,
                  meta: '860 words',
                },
              ],
            },
            {
              value: 'photographs',
              label: 'Photographs',
              icon: <Icon name="folder" />,
              items: [
                {
                  value: 'harbour',
                  label: 'Harbor at first light',
                  icon: <Icon name="image" />,
                  meta: '4.2 MB',
                },
                {
                  value: 'vineyard',
                  label: 'Pico vineyards',
                  icon: <Icon name="image" />,
                  meta: '3.8 MB',
                },
              ],
            },
            { value: 'cover', label: 'Cover', icon: <Icon name="image" />, meta: '6.1 MB' },
          ],
        },
        {
          value: 'issue-11',
          label: 'Issue 11, Winter light',
          icon: <Icon name="folder" />,
          items: [
            { value: 'winter-cover', label: 'Cover', icon: <Icon name="image" />, meta: '5.7 MB' },
          ],
        },
        {
          value: 'contracts',
          label: 'Contracts',
          icon: <Icon name="lock" />,
          meta: 'No access',
          disabled: true,
        },
      ]}
    />
  );
}
