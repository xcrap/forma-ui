import { Avatar, Badge, Icon, Item, ItemList } from '@forma-ui/react';

export default function Example() {
  return (
    <ItemList aria-label="People on the desk">
      <li>
        <Item
          href="/examples/html/"
          leading={<Avatar name="Ana Freitas" aria-hidden="true" />}
          description="Editor"
          trailing={<Icon name="chevron-right" />}
        >
          Ana Freitas
        </Item>
      </li>
      <li>
        <Item
          href="/examples/html/?view=photos"
          leading={<Avatar name="Marta Rocha" aria-hidden="true" />}
          description="Photographer"
          trailing={<Icon name="chevron-right" />}
        >
          Marta Rocha
        </Item>
      </li>
      <li>
        <Item
          leading={<Avatar name="João Costa" aria-hidden="true" />}
          description="Writer"
          trailing={<Badge dot>Away until Monday</Badge>}
        >
          João Costa
        </Item>
      </li>
    </ItemList>
  );
}
