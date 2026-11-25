import {
  Button,
  FilePicker,
  SelectMenu,
  Tabs,
  ToastTrigger,
  ToastRegion,
  type TabItem,
} from '@forma-ui/react';
import { enhance, notify } from '@forma-ui/core';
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
