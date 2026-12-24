import { Accordion, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Accordion
      appearance="outline"
      layout="separate"
      indicator="plus"
      defaultValue="pictures"
      items={[
        {
          value: 'pictures',
          icon: <Icon name="image" />,
          title: 'Pictures',
          description: 'At least 2,400 pixels wide',
          content: 'Send the original file and the name of the person who took it.',
        },
        {
          value: 'text',
          icon: <Icon name="file-text" />,
          title: 'Text',
          description: 'Up to 1,200 words',
          content: 'A headline, one line under it, and the story in plain text.',
        },
        {
          value: 'dates',
          icon: <Icon name="calendar" />,
          title: 'Dates',
          description: 'Ten days before print',
          content: 'Later than that, a story goes into the next issue.',
        },
      ]}
    />
  );
}
