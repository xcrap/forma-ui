import { useRef, useState } from 'react';
import { notify } from 'formafui';
import {
  ActionBar,
  Button,
  Card,
  CardBody,
  FormField,
  Input,
  SelectMenu,
  SettingsGroup,
  SettingsOptions,
  SettingsRow,
  Stack,
  Switch,
  Textarea,
  TimePicker,
  ToastRegion,
} from 'formafui/react';

const save = () => new Promise((resolve) => setTimeout(resolve, 600));

const start: Record<string, string> = {
  name: 'Island Journal',
  description: 'Stories from nine islands, four times a year.',
  digest: 'on',
  day: 'Friday',
  time: '07:30',
};

export default function SettingsPage() {
  const bar = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  // What Discard goes back to: the values that were saved last.
  const [saved, setSaved] = useState(start);
  const toasts = useRef<HTMLDivElement>(null);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        const sent = Object.fromEntries(new FormData(event.currentTarget)) as typeof start;
        setSaving(true);
        await save();
        setSaving(false);
        setSaved({ ...saved, digest: '', replies: '', ...sent });
        if (toasts.current) notify(toasts.current, 'Settings saved.', { tone: 'success' });
        // What is in the form now is what counts as unchanged from here on.
        bar.current?.dispatchEvent(new Event('fui:saved'));
      }}
    >
      <Stack>
        <Card>
          <CardBody>
            <Stack style={{ gap: 'var(--fui-space-8)' }}>
              <Stack>
                <FormField label="Name of the magazine" required>
                  <Input name="name" defaultValue={saved.name} />
                </FormField>
                <FormField label="Description" hint="Shown to search engines and in shared links.">
                  <Textarea name="description" rows={2} defaultValue={saved.description} />
                </FormField>
              </Stack>
              <SettingsGroup>
                <legend>Newsletter</legend>
                <SettingsRow>
                  <span>
                    <strong>Send a weekly digest</strong>
                    <small>The five most read stories of the week.</small>
                  </span>
                  <Switch name="digest" defaultChecked={Boolean(saved.digest)} />
                </SettingsRow>
                <SettingsOptions>
                  <FormField label="Day">
                    <SelectMenu
                      search="never"
                      name="day"
                      defaultValue={saved.day}
                      options={[
                        { value: 'Monday', label: 'Monday' },
                        { value: 'Wednesday', label: 'Wednesday' },
                        { value: 'Friday', label: 'Friday' },
                      ]}
                    />
                  </FormField>
                  <TimePicker label="Time" name="time" defaultValue={saved.time} step={900} />
                </SettingsOptions>
                <SettingsRow>
                  <span>
                    <strong>Tell editors about replies</strong>
                    <small>One email a day, only when there are any.</small>
                  </span>
                  <Switch name="replies" defaultChecked={Boolean(saved.replies)} />
                </SettingsRow>
              </SettingsGroup>
            </Stack>
          </CardBody>
        </Card>
        <ActionBar ref={bar} show="changes" message="Unsaved changes">
          <Button type="reset" variant="secondary" disabled={saving}>
            Discard
          </Button>
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
        </ActionBar>
      </Stack>
      <ToastRegion ref={toasts} />
    </form>
  );
}
