import { useState } from 'react';
import { Card, Editor, Stack, Text } from 'formafui/react';

const saved =
  '<h3 data-align="center">Caring for your bowl</h3><p data-align="center">Thrown by hand and fired twice, in our pottery by the harbor.</p><p data-align="justify">Wash it in warm water and let it dry in the air. The glaze takes the heat of an oven, but no sudden change: a bowl that comes out of the refrigerator needs a while on the table before it goes in.</p><p data-align="end">The pottery</p>';

export default function Example() {
  const [html, setHTML] = useState(saved);
  return (
    <Stack style={{ inlineSize: '32rem', maxInlineSize: '100%' }}>
      <Editor
        label="Care card"
        name="care"
        alignAs="attribute"
        textStyles={['paragraph', 'subheading']}
        tools={[
          'style',
          'bold',
          'italic',
          'align-start',
          'align-center',
          'align-end',
          'align-justify',
          'undo',
          'redo',
        ]}
        defaultHTML={saved}
        onContentChange={setHTML}
      />
      <Card>
        <Text layout="article" dangerouslySetInnerHTML={{ __html: html }} />
      </Card>
    </Stack>
  );
}
