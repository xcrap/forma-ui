import { useState } from 'react';
import { Cluster, Description, Dropdown, Icon } from '@forma-ui/react';

const issues = ['Issue 12', 'Issue 13', 'Issue 14'];

export default function Example() {
  const [issue, setIssue] = useState('Issue 12');
  const [shown, setShown] = useState({ notes: true, credits: false });
  return (
    <Cluster>
      <Dropdown
        id="story-menu"
        label="Story"
        triggerProps={{ variant: 'secondary' }}
        onSelect={(value) => {
          if (issues.includes(value)) setIssue(value);
          else if (value in shown)
            setShown({ ...shown, [value]: !shown[value as keyof typeof shown] });
        }}
        items={[
          { value: 'edit', label: 'Open the editor', icon: <Icon name="pencil" />, shortcut: '⌘E' },
          {
            value: 'copy',
            label: 'Make a copy',
            description: 'Without the notes',
            icon: <Icon name="copy" />,
          },
          {
            value: 'move',
            label: 'Move to',
            icon: <Icon name="folder" />,
            items: issues.map((name) => ({
              value: name,
              label: name,
              kind: 'radio',
              checked: name === issue,
            })),
          },
          {
            value: 'notes',
            label: 'Show notes',
            kind: 'checkbox',
            checked: shown.notes,
            keepOpen: true,
            separator: true,
          },
          {
            value: 'credits',
            label: 'Show credits',
            kind: 'checkbox',
            checked: shown.credits,
            keepOpen: true,
          },
          {
            value: 'delete',
            label: 'Delete',
            icon: <Icon name="trash-2" />,
            tone: 'danger',
            separator: true,
          },
        ]}
      />
      <Description role="status">In {issue}</Description>
    </Cluster>
  );
}
