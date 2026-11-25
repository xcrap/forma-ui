import { Popover, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Popover trigger="Reading settings" label="Reading settings">
      <Stack>
        <strong>Reading settings</strong>
        <label>
          <input type="checkbox" defaultChecked /> Show image captions
        </label>
        <label>
          <input type="checkbox" /> Include author notes
        </label>
      </Stack>
    </Popover>
  );
}
