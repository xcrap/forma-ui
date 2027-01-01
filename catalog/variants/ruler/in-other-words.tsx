import { Ruler } from 'formafui/react';

function asTime(value: number) {
  const [hours, minutes] = [Math.floor(value / 60) % 24, value % 60];
  return [hours, minutes].map((part) => String(part).padStart(2, '0')).join(':');
}

export default function Example() {
  return (
    <Ruler
      label="Lights out at"
      name="minutes"
      detent={60}
      min={1200}
      max={1560}
      step={10}
      defaultValue={1350}
      format={asTime}
    />
  );
}
