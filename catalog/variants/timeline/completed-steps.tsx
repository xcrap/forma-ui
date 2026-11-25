import { Timeline, TimelineItem } from '@forma-ui/react';

export default function Example() {
  return (
    <Timeline aria-label="Publication progress" data-orientation="vertical">
      <TimelineItem heading="Submitted" state="complete">
        <small>Editorial desk</small>
      </TimelineItem>
      <TimelineItem heading="In review" state="complete">
        <small>Copy team</small>
      </TimelineItem>
      <TimelineItem heading="Published" state="current">
        <small>Digital edition</small>
      </TimelineItem>
    </Timeline>
  );
}
