import { Slider } from '@forma-ui/react';

const time = new Intl.DateTimeFormat('en-US', { timeStyle: 'short', timeZone: 'UTC' });

export default function Example() {
  return (
    <Slider
      label="Send the newsletter at"
      name="minutes"
      min={300}
      max={720}
      step={15}
      defaultValue={450}
      format={(minutes) => time.format(minutes * 60_000)}
    />
  );
}
