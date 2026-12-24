import { Segmented } from '@forma-ui/react';

export default function Example() {
  return (
    <Segmented
      legend="Section"
      name="section"
      size="sm"
      appearance="ghost"
      defaultValue="harbor"
      options={[
        { value: 'all', label: 'Everything' },
        { value: 'harbor', label: 'Harbor' },
        { value: 'markets', label: 'Markets' },
        { value: 'kitchens', label: 'Kitchens' },
        { value: 'workshops', label: 'Workshops' },
        { value: 'weather', label: 'Weather' },
        { value: 'ferries', label: 'Ferries' },
        { value: 'letters', label: 'Letters' },
      ]}
    />
  );
}
