import { Radio, RadioGroup } from 'formafui/react';

export default function Example() {
  return (
    <RadioGroup legend="Print delivery" layout="inline">
      <label>
        <Radio name="delivery" value="standard" defaultChecked={false} />
        <span>
          <strong>Standard</strong>
        </span>
      </label>
      <label>
        <Radio name="delivery" value="express" defaultChecked />
        <span>
          <strong>Express</strong>
        </span>
      </label>
    </RadioGroup>
  );
}
