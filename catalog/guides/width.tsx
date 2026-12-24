import { DatePicker, Stack } from '@forma-ui/react';

export default function Example() {
  return (
    <Stack style={{ inlineSize: '20rem', maxInlineSize: '100%' }}>
      <DatePicker label="Edition" defaultValue="2026-12-04" />
      <DatePicker label="Deadline" defaultValue="2026-11-27" fullWidth />
    </Stack>
  );
}
