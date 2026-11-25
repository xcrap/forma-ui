import { useId } from 'react';
import { Radio, RadioGroup } from '@forma-ui/react';

export default function Example() {
  const groupName = useId();
  return (
    <RadioGroup legend="Print delivery">
      <label>
        <Radio name={groupName} value="standard" defaultChecked />
        <span>
          <strong>Standard</strong>
          <small>Arrives this week.</small>
        </span>
      </label>
      <label>
        <Radio name={groupName} value="express" defaultChecked={false} />
        <span>
          <strong>Express</strong>
          <small>Arrives tomorrow.</small>
        </span>
      </label>
    </RadioGroup>
  );
}
