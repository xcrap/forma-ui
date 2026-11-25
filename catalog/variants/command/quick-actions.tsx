import { useState } from 'react';
import {
  Badge,
  Card,
  CardBody,
  CardTitle,
  Cluster,
  CommandPalette,
  Description,
  Stack,
} from '@forma-ui/react';

const stages = [
  { value: 'Draft', label: 'Return to draft' },
  { value: 'In review', label: 'Request review' },
  { value: 'Ready', label: 'Mark ready for print' },
];
export default function Example() {
  const [stage, setStage] = useState('Draft');
  return (
    <Card data-layout="panel">
      <CardBody>
        <Stack>
          <Cluster align="between">
            <CardTitle>Issue 12 proof</CardTitle>
            <Badge variant={stage === 'Ready' ? 'success' : 'info'} role="status">
              {stage}
            </Badge>
          </Cluster>
          <Description>Set the proof’s production stage.</Description>
          <CommandPalette
            trigger="Change stage"
            label="Choose a production stage"
            items={stages}
            onSelect={setStage}
          />
        </Stack>
      </CardBody>
    </Card>
  );
}
