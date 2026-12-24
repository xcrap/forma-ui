import { Pillbox } from '@forma-ui/react';

export default function Example() {
  return (
    <Pillbox
      id="selection-limit-field"
      label="Edition sections"
      name="sections"
      summary="Select sections"
      maxSelections={2}
      defaultValue={['arts']}
      options={[
        { label: 'Arts', value: 'arts' },
        { label: 'Places', value: 'places' },
        { label: 'People', value: 'people' },
        { label: 'Opinion', value: 'opinion' },
      ]}
    />
  );
}
