import { Card, CardBody, Knob, Stack } from 'formafui/react';

export default function Example() {
  return (
    <Card layout="panel" style={{ inlineSize: '22rem', maxInlineSize: '100%' }}>
      <CardBody>
        <Stack style={{ gap: 'var(--fui-space-8)' }}>
          <div>
            <h3 data-part="title">Reading goal</h3>
            <p data-part="description">We remind you in the evening when there is some left.</p>
          </div>
          <Knob
            label="Every day"
            name="minutes"
            unit=" min"
            min={0}
            max={120}
            step={5}
            defaultValue={45}
            style={{ justifySelf: 'center' }}
          />
        </Stack>
      </CardBody>
    </Card>
  );
}
