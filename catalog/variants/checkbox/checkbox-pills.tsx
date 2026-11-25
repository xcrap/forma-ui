import { Checkbox, CheckboxGroup, CheckboxOption } from '@forma-ui/react';

export default function Example() {
  return (
    <CheckboxGroup data-layout="pills">
      <legend>Delivery channels</legend>
      <CheckboxOption>
        <Checkbox name="channel" value="email" defaultChecked />
        <span data-part="label">Email</span>
      </CheckboxOption>
      <CheckboxOption>
        <Checkbox name="channel" value="push" defaultChecked />
        <span data-part="label">Push</span>
      </CheckboxOption>
    </CheckboxGroup>
  );
}
