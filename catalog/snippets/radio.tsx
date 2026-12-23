import { Radio, RadioGroup } from '@forma-ui/react';

export default function Example() {
  return (
    <RadioGroup legend="Image rights" layout="cards">
      <label>
        <Radio name="rights" value="staff" defaultChecked />
        <span>
          <strong>Staff photography</strong>
          <small>Credited to the editorial team.</small>
        </span>
      </label>
      <label>
        <Radio name="rights" value="licensed" />
        <span>
          <strong>Licensed image</strong>
          <small>Credit the original photographer.</small>
        </span>
      </label>
    </RadioGroup>
  );
}
