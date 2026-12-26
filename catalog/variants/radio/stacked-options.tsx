import { Radio, RadioGroup } from 'formafui/react';

export default function Example() {
  return (
    <RadioGroup legend="Print delivery">
      <label>
        <Radio name="delivery" value="standard" defaultChecked />
        <span>
          <strong>Standard</strong>
          <small>Arrives this week.</small>
        </span>
      </label>
      <label>
        <Radio name="delivery" value="express" defaultChecked={false} />
        <span>
          <strong>Express</strong>
          <small>Arrives tomorrow.</small>
        </span>
      </label>
    </RadioGroup>
  );
}
