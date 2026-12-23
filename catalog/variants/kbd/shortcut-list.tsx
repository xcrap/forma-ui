import { Card, CardBody, CardHeader, CardTitle, Kbd } from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardHeader>
        <CardTitle>Proofing shortcuts</CardTitle>
      </CardHeader>
      <CardBody>
        <dl data-part="shortcut-list">
          <div>
            <dt>Approve the page</dt>
            <dd>
              <Kbd keys={['command', 'enter']} />
            </dd>
          </div>
          <div>
            <dt>Add a comment</dt>
            <dd>
              <Kbd keys={['option', 'command', 'M']} />
            </dd>
          </div>
          <div>
            <dt>Next and previous page</dt>
            <dd>
              <Kbd keys="right" /> <Kbd keys="left" />
            </dd>
          </div>
          <div>
            <dt>Send back to the writer</dt>
            <dd>
              <Kbd keys={['shift', 'command', 'backspace']} />
            </dd>
          </div>
          <div>
            <dt>Go to the desk</dt>
            <dd>
              <Kbd keys="G" /> then <Kbd keys="D" />
            </dd>
          </div>
        </dl>
      </CardBody>
    </Card>
  );
}
