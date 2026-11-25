import { Switch } from '@forma-ui/react';

export default function Example() {
  return (
    <fieldset data-ui="settings-group">
      <legend>Before publishing</legend>
      <label data-ui="settings-row" data-position="leading">
        <span>
          <strong>Notify subscribers</strong>
          <small>Send the story to everyone following this section.</small>
        </span>
        <Switch name="notify" defaultChecked />
      </label>
      <label data-ui="settings-row" data-position="leading">
        <span>
          <strong>Allow comments</strong>
          <small>Readers can reply for thirty days.</small>
        </span>
        <Switch name="comments" />
      </label>
    </fieldset>
  );
}
