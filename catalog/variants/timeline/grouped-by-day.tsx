import { Icon, Timeline, TimelineGroup, TimelineItem } from '@forma-ui/react';

export default function Example() {
  return (
    <Timeline variant="activity" aria-label="What happened to the June issue">
      <TimelineGroup heading="Today">
        <TimelineItem
          icon={<Icon name="check" />}
          tone="success"
          heading="Ana approved the cover"
          time="11:40"
          dateTime="2026-06-02T11:40"
        />
        <TimelineItem
          icon={<Icon name="message-square" />}
          heading="Marta left two notes"
          time="09:15"
          dateTime="2026-06-02T09:15"
        />
      </TimelineGroup>
      <TimelineGroup heading="Yesterday">
        <TimelineItem
          icon={<Icon name="upload" />}
          heading="João sent the map"
          time="17:05"
          dateTime="2026-06-01T17:05"
        />
      </TimelineGroup>
    </Timeline>
  );
}
