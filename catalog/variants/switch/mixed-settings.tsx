import { Checkbox, Select, Switch } from '@forma-ui/react';

export default function Example() {
  return (
    <fieldset data-ui="settings-group">
      <legend>Reading preferences</legend>
      <label data-ui="settings-row">
        <span>
          <strong>Edition</strong>
          <small>Sets the stories on your front page.</small>
        </span>
        <Select controlSize="sm" name="edition">
          <option>Pico</option>
          <option>Faial</option>
          <option>Flores</option>
        </Select>
      </label>
      <label data-ui="settings-row">
        <span>
          <strong>Morning briefing</strong>
          <small>Five stories by email at seven.</small>
        </span>
        <Switch name="briefing" defaultChecked />
      </label>
      <label data-ui="settings-row">
        <span>
          <strong>Show photo credits</strong>
          <small>List photographers under each image.</small>
        </span>
        <Checkbox name="credits" defaultChecked />
      </label>
    </fieldset>
  );
}
