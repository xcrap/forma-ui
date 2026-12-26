import { DatePicker, DatetimePicker, Stack, Words } from 'formafui/react';

export default function Example() {
  return (
    <Words dateFormat="iso">
      <Stack>
        <DatetimePicker
          id="story-online"
          name="online"
          label="Story goes online"
          defaultValue="2027-05-12T17:15"
        />
        <DatePicker
          id="story-printed"
          name="print_from"
          label="In print from"
          defaultValue="2027-05-14"
          end={{
            id: 'story-printed-until',
            name: 'print_until',
            label: 'Until',
            defaultValue: '2027-05-20',
          }}
        />
      </Stack>
    </Words>
  );
}
