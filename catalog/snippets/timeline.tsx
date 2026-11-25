import { Timeline, TimelineItem } from '@forma-ui/react';

export default function Example() {
  return (
    <Timeline aria-label="Publication history">
      <TimelineItem state="complete" heading="Draft submitted">
        <p>09:15 · Editor received the story.</p>
      </TimelineItem>
      <TimelineItem state="current" heading="Copy review">
        <p>10:30 · Edits are in progress.</p>
      </TimelineItem>
      <TimelineItem state="upcoming" heading="Publication">
        <p>Scheduled for Friday.</p>
      </TimelineItem>
    </Timeline>
  );
}
