import { Timeline, TimelineItem } from '@forma-ui/react';

export default function Example() {
  return (
    <Timeline data-variant="activity" aria-label="Issue history">
      <TimelineItem state="complete" heading="Cover approved">
        <time dateTime="2026-05-14">14 May 2026</time>
      </TimelineItem>
      <TimelineItem state="complete" heading="Proofs sent to print">
        <time dateTime="2026-05-16">16 May 2026</time>
      </TimelineItem>
    </Timeline>
  );
}
