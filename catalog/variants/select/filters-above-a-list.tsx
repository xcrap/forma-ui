import { Cluster, SelectMenu } from '@forma-ui/react';

export default function Example() {
  return (
    <Cluster>
      <SelectMenu
        label="Status"
        name="status"
        layout="inline"
        search="auto"
        placeholder="All"
        defaultValue="review"
        options={[
          { value: 'draft', label: 'Draft' },
          { value: 'review', label: 'In review' },
          { value: 'published', label: 'Published' },
        ]}
      />
      <SelectMenu
        label="Section"
        name="section"
        layout="inline"
        search="auto"
        placeholder="All"
        options={[
          { value: 'field-notes', label: 'Field notes' },
          { value: 'dispatches', label: 'Dispatches' },
          { value: 'culture', label: 'Culture' },
        ]}
      />
    </Cluster>
  );
}
