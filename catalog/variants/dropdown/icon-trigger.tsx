import { Dropdown, Icon } from '@forma-ui/react';

export default function Example() {
  return (
    <Dropdown
      label={
        <>
          <Icon name="layers" />
          {' Issue menu'}
        </>
      }
      triggerProps={{ variant: 'secondary' }}
    >
      <>
        <a href="/#/composer">Write a note</a>
        <a href="/#/editor">Open editor</a>
      </>
    </Dropdown>
  );
}
