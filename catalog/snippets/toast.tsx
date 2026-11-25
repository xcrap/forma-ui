import { notify } from '@forma-ui/core';
import { useRef } from 'react';
import {
  Button,
  Card,
  CardBody,
  CardTitle,
  Cluster,
  Description,
  ToastRegion,
} from '@forma-ui/react';

export default function Example() {
  const region = useRef<HTMLDivElement>(null);
  return (
    <Card data-layout="panel">
      <CardBody>
        <Cluster align="between">
          <div>
            <CardTitle>Review notification</CardTitle>
            <Description>Show the message an editor receives.</Description>
          </div>
          <Button
            onClick={() =>
              region.current && notify(region.current, 'Your draft is ready for review.')
            }
          >
            Preview notice
          </Button>
        </Cluster>
      </CardBody>
      <ToastRegion ref={region} />
    </Card>
  );
}
