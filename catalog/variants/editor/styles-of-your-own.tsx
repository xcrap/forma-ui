import { Editor } from 'formafui/react';

const formats = [
  { name: 'lead', label: 'Lead', type: 'paragraph', keys: 'Mod+Alt+1' },
  { name: 'note', label: 'Note', type: 'paragraph' },
  { name: 'small-caps', label: 'Small caps', keys: 'Mod+Shift+K' },
  { name: 'place', label: 'Place', attribute: 'data-term', icon: 'map-pin' },
] as const;

export default function Example() {
  return (
    <Editor
      style={{ inlineSize: '32rem', maxInlineSize: '100%' }}
      label="Harvest story"
      name="story"
      formats={formats}
      tools={['style', 'bold', 'italic', 'small-caps', 'place', 'link', 'undo', 'redo']}
    >
      <h2>Vintage on the black rock</h2>
      <p className="lead">
        The vines grow in the cracks of the lava, each behind its own low wall.
      </p>
      <p>
        The harvest starts in <span className="small-caps">August</span> close to the sea at{' '}
        <span data-term="place">Lajido</span> and climbs with the weeks.
      </p>
      <p className="note">The cooperative opens its cellar on weekdays.</p>
    </Editor>
  );
}
