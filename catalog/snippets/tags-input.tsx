import { TagsInput } from 'formafui/react';

export default function Example() {
  return (
    <TagsInput
      id="keywords"
      label="Keywords"
      name="keywords"
      placeholder="Add a keyword"
      defaultValue={['harbor', 'lighthouse']}
      suggestions={['ferry', 'fishing', 'harbor', 'lighthouse', 'volcano', 'whales']}
    />
  );
}
