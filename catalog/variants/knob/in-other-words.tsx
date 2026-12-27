import { Knob } from 'formafui/react';

function inWords(value: number) {
  const [hours, minutes] = [Math.floor(value / 60), value % 60];
  return hours ? `${hours} h ${String(minutes).padStart(2, '0')}` : `${minutes} min`;
}

export default function Example() {
  return (
    <Knob
      label="Stop playing in"
      name="minutes"
      face="line"
      detent={60}
      min={0}
      max={180}
      step={5}
      defaultValue={75}
      format={inWords}
    />
  );
}
