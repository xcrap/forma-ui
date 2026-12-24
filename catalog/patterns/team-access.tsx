import { useEffect, useRef, useState } from 'react';
import {
  AlertDialog,
  Avatar,
  Button,
  Card,
  CardHeader,
  CardTitle,
  Description,
  Icon,
  Item,
  ItemList,
  Select,
} from '@forma-ui/react';

const start = [
  { name: 'Ana Freitas', initials: 'AF', role: 'Editor' },
  { name: 'João Costa', initials: 'JC', role: 'Editor' },
  { name: 'Marta Rocha', initials: 'MR', role: 'Contributor' },
  { name: 'Rui Melo', initials: 'RM', role: 'Contributor' },
];

export default function TeamAccess() {
  const [team, setTeam] = useState(start);
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const next = useRef<number>(undefined);

  // The button that was pressed goes with its row, so the focus moves to the row in its place, and
  // to the title once nobody is left.
  useEffect(() => {
    if (next.current === undefined) return;
    const roles = [...(list.current?.querySelectorAll('select') ?? [])];
    (roles[next.current] ?? roles.at(-1) ?? title.current)?.focus();
    next.current = undefined;
  }, [team]);
  return (
    <Card>
      <CardHeader>
        <CardTitle ref={title} tabIndex={-1} style={{ outline: 'none' }}>
          Team
        </CardTitle>
        <Description>Editors can publish. Contributors can only draft.</Description>
      </CardHeader>
      <ItemList ref={list} aria-label="Team">
        {team.map(({ name, initials, role }, index) => (
          <li key={name}>
            <Item
              leading={
                <Avatar size="sm" aria-hidden="true">
                  {initials}
                </Avatar>
              }
              trailing={
                <>
                  <Select
                    controlSize="sm"
                    aria-label={'Role of ' + name}
                    value={role}
                    onChange={(event) => {
                      const { value } = event.currentTarget;
                      setTeam(
                        team.map((one) => (one.name === name ? { ...one, role: value } : one)),
                      );
                    }}
                  >
                    <option>Editor</option>
                    <option>Contributor</option>
                  </Select>
                  <AlertDialog
                    trigger={<Icon name="x" />}
                    triggerProps={{
                      size: 'sm',
                      variant: 'ghost',
                      iconOnly: true,
                      'aria-label': 'Remove ' + name,
                    }}
                    title={`Remove ${name} from the team?`}
                    description="Their stories stay. They can no longer open the desk."
                    confirmLabel="Remove"
                    tone="danger"
                    onConfirm={() => {
                      next.current = index;
                      setTeam(team.filter((one) => one.name !== name));
                    }}
                  />
                </>
              }
            >
              {name}
            </Item>
          </li>
        ))}
      </ItemList>
      {!team.length && (
        <Button
          variant="secondary"
          onClick={() => {
            next.current = 0;
            setTeam(start);
          }}
        >
          Bring everybody back
        </Button>
      )}
    </Card>
  );
}
