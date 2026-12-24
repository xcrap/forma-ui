import { Segmented } from '@forma-ui/react';

export default function Example() {
  return (
    <Segmented
      legend="Notes on this story"
      name="notes-filter"
      defaultValue="open"
      options={[
        { value: 'open', label: 'Open', count: 4 },
        { value: 'answered', label: 'Answered', count: 18 },
        { value: 'all', label: 'All', count: 22 },
      ]}
    />
  );
}
