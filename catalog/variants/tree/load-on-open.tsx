import { useState } from 'react';
import { Icon, Tree, type TreeItem } from '@forma-ui/react';

const photographs = ['Harbor at first light', 'Nets on the quay', 'The last ferry'];

export default function Example() {
  const [items, setItems] = useState<TreeItem[]>([
    { value: 'flores', label: 'Flores', icon: <Icon name="folder" />, lazy: true },
    { value: 'pico', label: 'Pico', icon: <Icon name="folder" />, lazy: true },
  ]);
  async function load(value: string) {
    await new Promise((done) => setTimeout(done, 600));
    const below = photographs.map((label, index) => ({
      value: value + '-' + index,
      label,
      icon: <Icon name="image" />,
    }));
    setItems((all) => all.map((item) => (item.value === value ? { ...item, items: below } : item)));
  }
  return <Tree id="photo-archive" label="Photo archive" items={items} onLoadItems={load} />;
}
