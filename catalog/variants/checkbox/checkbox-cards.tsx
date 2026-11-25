import { Checkbox, CheckboxGroup, CheckboxOption } from '@forma-ui/react';

export default function Example() {
  return (
    <CheckboxGroup data-layout="cards">
      <legend>Delivery channels</legend>
      <CheckboxOption>
        <Checkbox name="channel" value="email" defaultChecked />
        <span data-part="label">Email</span>
        <small data-part="description">Send a daily digest.</small>
      </CheckboxOption>
      <CheckboxOption>
        <Checkbox name="channel" value="push" defaultChecked={false} />
        <span data-part="label">Push</span>
        <small data-part="description">Send an instant alert.</small>
      </CheckboxOption>
    </CheckboxGroup>
  );
}
