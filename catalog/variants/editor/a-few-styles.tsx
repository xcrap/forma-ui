import { Editor, FormField } from 'formafui/react';

export default function Example() {
  return (
    <FormField
      label="Description"
      hint="Shown under the photographs."
      style={{ inlineSize: '22rem', maxInlineSize: '100%' }}
    >
      <Editor
        name="description"
        size="sm"
        formats={[
          { name: 'hint', label: 'Small print', type: 'paragraph', className: 'small-print' },
        ]}
        textStyles={['paragraph', 'subheading', 'hint']}
        tools={['style', 'bold', 'list']}
        defaultHTML='<p>A wide bowl for salads and bread, glazed in the green of the crater lakes.</p><p class="small-print">Every piece differs a little in color.</p>'
      />
    </FormField>
  );
}
