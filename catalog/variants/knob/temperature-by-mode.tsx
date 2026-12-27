import { useState } from 'react';
import { Knob, Segmented, Stack } from 'formafui/react';

export default function Example() {
  const [mode, setMode] = useState('21');
  const [goal, setGoal] = useState(21);
  return (
    <Stack style={{ justifyItems: 'center', gap: 'var(--fui-space-6)' }}>
      <Knob
        label="Living room"
        size="lg"
        face="dots"
        unit="°"
        min={15}
        max={27}
        step={0.5}
        value={goal}
        onValueChange={setGoal}
        disabled={mode === 'off'}
        now={20}
        line={{
          above: 'Heating to {value}',
          same: 'Holding {value}',
          below: 'Cooling to {value}',
          off: 'Off, {now} inside',
        }}
      />
      <Segmented
        legend="Mode"
        hideLegend
        name="climate-mode"
        options={[
          { value: 'off', label: 'Off' },
          { value: '17.5', label: 'Eco' },
          { value: '21', label: 'Comfort' },
        ]}
        value={mode}
        onValueChange={(next) => {
          setMode(next);
          if (next !== 'off') setGoal(Number(next));
        }}
      />
    </Stack>
  );
}
