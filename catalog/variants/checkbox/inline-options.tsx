import { Checkbox, CheckboxGroup, Cluster } from '@forma-ui/react';

export default function Example() {
  return (
    <CheckboxGroup data-variant="inline">
      <legend>Export formats</legend>
      <Cluster>
        <label>
          <Checkbox name="format" value="pdf" defaultChecked /> PDF
        </label>
        <label>
          <Checkbox name="format" value="epub" /> EPUB
        </label>
        <label>
          <Checkbox name="format" value="txt" /> Plain text
        </label>
      </Cluster>
    </CheckboxGroup>
  );
}
