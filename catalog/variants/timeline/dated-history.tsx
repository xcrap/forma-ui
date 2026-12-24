import { Timeline, TimelineItem } from '@forma-ui/react';

export default function Example() {
  return (
    <Timeline variant="activity" aria-label="Issue history">
      <TimelineItem state="complete" heading="Cover approved">
        <time dateTime="2026-05-14">May 14, 2026</time>
      </TimelineItem>
      <TimelineItem state="complete" heading="Proofs sent to print">
        <time dateTime="2026-05-16">May 16, 2026</time>
      </TimelineItem>
    </Timeline>
  );
}
