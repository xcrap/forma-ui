import { Accordion } from '@forma-ui/react';
import { CodeBlock } from './CodeBlock';

/** Source that opens under its own title, with the button that copies it in the same row. */
export function SourceFold({
  title,
  label,
  source,
  styles,
  open = false,
  live,
  className = '',
}: {
  title: string;
  label: string;
  source: string;
  /** Rules that Copy puts in front of the source. */
  styles?: string;
  open?: boolean;
  live?: boolean;
  className?: string;
}) {
  return (
    <Accordion
      className={'lab-code ' + className}
      size="sm"
      indicatorPosition="leading"
      defaultValue={open ? 'source' : undefined}
      items={[
        {
          value: 'source',
          title,
          content: <CodeBlock label={label} source={source} styles={styles} live={live} />,
        },
      ]}
    />
  );
}
