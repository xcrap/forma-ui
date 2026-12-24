import '@forma-ui/core/styles.css';
import '@forma-ui/core/styles/base.css';
import {
  Button,
  FilePicker,
  SelectMenu,
  Tabs,
  ToastTrigger,
  ToastRegion,
  type TabItem,
} from '@forma-ui/react';
import { FormField, Input } from '@forma-ui/react/primitives';
import { Sidebar, Tree } from '@forma-ui/react/workspace';
import { NumberInput, Segmented } from '@forma-ui/react/inputs';
import { Heatmap, Stat } from '@forma-ui/react/insights';
import { AlertDialog, Banner } from '@forma-ui/react/surfaces';
import { enhance, notify, type NotifyHandle } from '@forma-ui/core';
import { dialogBehaviors, enhanceWith, treeBehaviors } from '@forma-ui/core/behaviors';
import { saveAppearance, type Appearance } from '@forma-ui/core/theme';
import { enhanceFilePicker } from '@forma-ui/core/file-picker';

const items: TabItem[] = [{ value: 'article', label: 'Article', content: 'Preview' }];
export const controls = (
  <>
    <Button variant="secondary">Cancel</Button>
    <FilePicker label="Cover image" multiple name="images" />
    <SelectMenu
      label="Edition"
      clearable
      options={[{ value: 'pico', label: 'Pico', description: 'Island edition', icon: 'file-text' }]}
    />
    <ToastTrigger targetId="save-notice" message="Story saved" tone="success">
      Save
    </ToastTrigger>
    <ToastRegion id="save-notice" />
    <Tabs label="View" items={items} onValueChange={(value) => value.toUpperCase()} />
  </>
);

export function mount(region: HTMLElement, picker: HTMLElement) {
  const stopEnhancements = enhance(region);
  const stopPicker = enhanceFilePicker(picker);
  const closeToast = notify(region, 'Article saved');
  return () => {
    closeToast();
    stopPicker();
    stopEnhancements();
  };
}

export const workspace = (
  <Sidebar label="Desk" groups={[{ items: [{ label: 'Stories', href: '/stories' }] }]}>
    <Banner heading="Issue 12 is out." dismissible onDismiss={(event) => event.preventDefault()} />
    <Tree label="Files" items={[{ value: 'cover', label: 'Cover' }]} />
    <Stat label="Readers" value="48,210" trend={[1, 2, 3]} />
    <Heatmap title="Stories filed" measure="stories" start="2025-10-01" values={[1, null, 3]} />
    <FormField label="Credit" error="Add a credit" required>
      <Input name="credit" />
    </FormField>
    <NumberInput aria-label="Pages" prefix={<b>p.</b>} min={1} />
    <Segmented
      legend="View"
      options={[{ value: 'list', label: 'List' }]}
      onValueChange={(value) => value.toUpperCase()}
    />
    <AlertDialog
      open
      onOpenChange={(open: boolean) => open}
      title="Delete?"
      description="This cannot be undone."
      confirmLabel="Delete"
      onConfirm={async () => {}}
    />
  </Sidebar>
);

export function partial(region: HTMLElement) {
  const theme: Appearance = 'system';
  saveAppearance(theme);
  const message: NotifyHandle = notify(region, 'Saving');
  message.update('Saved', { tone: 'success' });
  return enhanceWith([...dialogBehaviors, ...treeBehaviors], region);
}
