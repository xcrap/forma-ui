import { Radio, RadioGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <RadioGroup legend="Page orientation" data-variant="inline">
      <label>
        <Radio name="orientation" value="portrait" defaultChecked />
        Portrait
      </label>
      <label>
        <Radio name="orientation" value="landscape" />
        Landscape
      </label>
    </RadioGroup>
  );
}
