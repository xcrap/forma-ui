import { useId } from 'react';
import { Button, HoldButton, SettingsGroup } from 'formafui/react';

// Stands in for a request to your server.
const remove = () => new Promise((resolve) => setTimeout(resolve, 1200));

export default function Example() {
  const hint = useId();
  return (
    <SettingsGroup>
      <legend>Workspace</legend>
      <div data-fui="settings-row">
        <span>
          <strong>Export everything</strong>
          <small>One file with all stories and photographs.</small>
        </span>
        <Button variant="secondary">Export</Button>
      </div>
      <div data-fui="settings-row">
        <span>
          <strong>Delete this workspace</strong>
          <small id={hint}>Its 48 stories go with it, and nobody can bring them back.</small>
        </span>
        <HoldButton
          tone="danger"
          doneTick
          doneLabel="Deleted"
          aria-describedby={hint}
          onClick={remove}
        >
          Hold to delete
        </HoldButton>
      </div>
    </SettingsGroup>
  );
}
