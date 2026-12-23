import { useId } from 'react';
import { NumberInput } from '@forma-ui/react';

export default function Example() {
  const id = useId();
  return (
    <div data-ui="settings-row">
      <span>
        <label htmlFor={id}>
          <strong>Signed prints</strong>
        </label>
        <small id={id + '-hint'}>Eight left of the caldera edition.</small>
      </span>
      <NumberInput
        id={id}
        name="prints"
        min={1}
        max={8}
        defaultValue={2}
        layout="split"
        controlSize="sm"
        decrementLabel="One print fewer"
        incrementLabel="One more print"
        aria-describedby={id + '-hint'}
      />
    </div>
  );
}
