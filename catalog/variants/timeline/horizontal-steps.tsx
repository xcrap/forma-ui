import { Timeline, TimelineItem } from '@forma-ui/react';

export default function Example() {
  return (
    <Timeline aria-label="Publication progress" data-orientation="horizontal">
      <TimelineItem heading="Submitted" state="complete"></TimelineItem>
      <TimelineItem heading="In review" state="current"></TimelineItem>
      <TimelineItem heading="Published" state="upcoming"></TimelineItem>
    </Timeline>
  );
}
