import { Cluster, SelectMenu } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <SelectMenu
        label="Status"
        name="status"
        multiple
        layout="inline"
        search="auto"
        placeholder="All"
        clearable
        defaultValue={['review', 'scheduled']}
        options={[
          { value: 'draft', label: 'Draft' },
          { value: 'review', label: 'In review' },
          { value: 'scheduled', label: 'Scheduled' },
          { value: 'published', label: 'Published' },
        ]}
      />
      <SelectMenu
        label="Section"
        name="section"
        multiple
        layout="inline"
        search="auto"
        placeholder="All"
        clearable
        options={[
          { value: 'field-notes', label: 'Field notes', group: 'Magazine' },
          { value: 'dispatches', label: 'Dispatches', group: 'Magazine' },
          { value: 'culture', label: 'Culture', group: 'Magazine' },
          { value: 'monday-letter', label: 'Monday letter', group: 'Newsletter' },
          { value: 'tide-report', label: 'Tide report', group: 'Newsletter' },
        ]}
      />
    </Cluster>
  );
}
