import { createElement as h, Fragment, useState } from 'react';
import { Badge } from '@forma-ui/react/primitives';
import { FilePicker } from '@forma-ui/react/admin';
import { Dialog, DialogClose, Segmented, Tabs, useAppearance } from '@forma-ui/react';
import { ToastRegion } from '@forma-ui/react/interactions';
import { Editor } from '@forma-ui/react/rich';

function ControlledTabs() {
  const [view, setView] = useState('proof');
  const [locked, setLocked] = useState(true);
  return h(
    Fragment,
    null,
    h('button', { onClick: () => setLocked(false) }, 'Unlock view'),
    h('button', { onClick: () => setView('proof') }, 'Return to proof'),
    h(Tabs, {
      label: 'Proofing',
      orientation: 'vertical',
      value: view,
      items: [
        { value: 'proof', label: 'Proof', content: 'Current proof' },
        { value: 'notes', label: 'Notes', content: 'Review notes' },
      ],
      onValueChange: (next) => {
        if (!locked) setView(next);
      },
    }),
  );
}

function Mode() {
  const { appearance, dark, setAppearance } = useAppearance();
  return h(Segmented, {
    legend: dark ? 'Dark now' : 'Light now',
    options: ['light', 'dark', 'system'].map((value) => ({ value, label: 'Mode ' + value })),
    value: appearance,
    onValueChange: setAppearance,
  });
}

export function App() {
  return h(
    Fragment,
    null,
    h(Badge, { variant: 'success' }, 'Published'),
    h(
      Dialog,
      { title: 'Review article', trigger: 'Open review' },
      h(DialogClose, null, 'Finished'),
    ),
    h(Tabs, {
      label: 'Article',
      items: [
        { value: 'draft', label: 'Draft', content: 'Draft text' },
        { value: 'history', label: 'History', content: 'Version history' },
      ],
    }),
    h(FilePicker, { label: 'Cover image', name: 'cover' }),
    h(ToastRegion),
    h(Editor, { label: 'Story', name: 'story' }, h('p', null, 'The first text')),
    h(ControlledTabs),
    h(Mode),
  );
}
