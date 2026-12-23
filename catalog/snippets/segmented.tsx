import { Segmented } from '@forma-ui/react';

export default function Example() {
  return (
    <Segmented
      legend="Show stories"
      name="story-status"
      defaultValue="all"
      options={[
        { value: 'all', label: 'All' },
        { value: 'draft', label: 'Drafts' },
        { value: 'published', label: 'Published' },
      ]}
    />
  );
}
