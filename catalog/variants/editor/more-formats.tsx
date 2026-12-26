import { Editor } from 'formafui/react';

export default function Example() {
  return (
    <Editor
      label="Poster"
      name="poster"
      tools={[
        'heading',
        'bold',
        'italic',
        'underline',
        'strike',
        'highlight',
        'link',
        'align-start',
        'align-center',
        'align-end',
        'align-justify',
        'undo',
        'redo',
      ]}
      defaultHTML='<h2 style="text-align: center">Night ferry</h2><p style="text-align: center"><mark>June 12 to September 14</mark></p><p>The last boat leaves at <s>20:45</s> 21:30. Tickets are checked <u>on board</u>.</p><p style="text-align: end">The harbor office</p>'
    />
  );
}
