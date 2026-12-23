import { Icon, Tree } from '@forma-ui/react';

export default function Example() {
  return (
    <Tree
      id="site-files"
      size="sm"
      guides="none"
      label="Site files"
      defaultExpanded={['site', 'pages']}
      defaultSelected="page-map"
      items={[
        {
          value: 'site',
          label: 'island-journal',
          icon: <Icon name="folder" />,
          items: [
            {
              value: 'pages',
              label: 'pages',
              icon: <Icon name="folder" />,
              items: [
                { value: 'page-home', label: 'index.html', icon: <Icon name="file" /> },
                { value: 'page-map', label: 'walking-map.html', icon: <Icon name="file" /> },
                { value: 'page-tides', label: 'tide-tables.html', icon: <Icon name="file" /> },
              ],
            },
            {
              value: 'styles',
              label: 'styles',
              icon: <Icon name="folder" />,
              items: [{ value: 'styles-print', label: 'print.css', icon: <Icon name="code" /> }],
            },
            { value: 'readme', label: 'README.md', icon: <Icon name="info" /> },
          ],
        },
      ]}
    />
  );
}
