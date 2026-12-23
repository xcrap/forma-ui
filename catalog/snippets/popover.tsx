import { Checkbox, Popover, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Popover trigger="Reading settings" label="Reading settings">
      <Stack>
        <strong>Reading settings</strong>
        <label>
          <Checkbox defaultChecked /> Show image captions
        </label>
        <label>
          <Checkbox /> Include author notes
        </label>
      </Stack>
    </Popover>
  );
}
