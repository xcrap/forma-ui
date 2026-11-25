import { useState } from 'react';
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardTitle,
  Cluster,
  Description,
  Progress,
  Stack,
} from '@forma-ui/react';

export default function Example() {
  const [finished, setFinished] = useState(2);
  return (
    <Card data-layout="panel">
      <CardBody>
        <Stack>
          <Cluster align="between">
            <CardTitle>Issue checklist</CardTitle>
            <span>{finished} / 4</span>
          </Cluster>
          <Progress aria-label="Completed checks" value={finished} max={4} />
          <Description>
            {
              [
                'Check the headline.',
                'Verify the byline.',
                'Review the cover photo.',
                'Confirm the release date.',
                'Ready to publish.',
              ][finished]
            }
          </Description>
        </Stack>
      </CardBody>
      <CardFooter>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setFinished(finished === 4 ? 0 : finished + 1)}
        >
          {finished === 4 ? 'Start again' : 'Complete next check'}
        </Button>
      </CardFooter>
    </Card>
  );
}
