import { Pillbox } from '@forma-ui/react';

export default function Example() {
  return (
    <Pillbox
      label="Review teams"
      summary="Assign teams"
      name="teams"
      defaultValue={['copy', 'photo']}
      options={[
        { value: 'copy', label: 'Copy editors' },
        { value: 'photo', label: 'Photo desk' },
        { value: 'audio', label: 'Audio desk' },
        { value: 'archive', label: 'Archive team', disabled: true },
      ]}
    />
  );
}
