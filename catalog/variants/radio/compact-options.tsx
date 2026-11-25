import { useId } from 'react';
import { Radio, RadioGroup } from '@forma-ui/react';

export default function Example() {
  const groupName = useId();
  return (
    <RadioGroup legend="Print delivery" data-variant="inline">
      <label>
        <Radio name={groupName} value="standard" defaultChecked={false} />
        <span>
          <strong>Standard</strong>
        </span>
      </label>
      <label>
        <Radio name={groupName} value="express" defaultChecked />
        <span>
          <strong>Express</strong>
        </span>
      </label>
    </RadioGroup>
  );
}
