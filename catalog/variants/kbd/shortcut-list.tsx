import { Card, CardBody, CardHeader, CardTitle, Kbd, KbdItem, KbdList } from '@forma-ui/react';

export default function Example() {
  return (
    <Card layout="panel">
      <CardHeader>
        <CardTitle>Proofing shortcuts</CardTitle>
      </CardHeader>
      <CardBody>
        <KbdList>
          <KbdItem label="Approve the page" keys={['command', 'enter']} />
          <KbdItem label="Add a comment" keys={['option', 'command', 'M']} />
          <KbdItem label="Next and previous page">
            <Kbd keys="right" /> <Kbd keys="left" />
          </KbdItem>
          <KbdItem label="Send back to the writer" keys={['shift', 'command', 'backspace']} />
          <KbdItem label="Go to the desk">
            <Kbd keys="G" /> then <Kbd keys="D" />
          </KbdItem>
        </KbdList>
      </CardBody>
    </Card>
  );
}
