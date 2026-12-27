import { useState, type ReactNode, type MouseEvent } from 'react';
import {
  ChevronRight,
  Layers3,
  Star,
  Clock3,
  Trash2,
  Folder,
  Plus,
  Hash,
  Settings2,
  Ellipsis,
  ChevronDown,
} from 'lucide-react';
import { Sidebar as Navigation, Button, type SidebarGroup, type SidebarLink } from 'formafui/react';
import type { Category, Prompt } from './library';
import logo from './mark.svg';
import { preference, remember } from './preferences';

export type Section = 'All prompts' | 'Favorites' | 'Recent' | 'Trash';
export const sections = { 'All prompts': Layers3, Favorites: Star, Recent: Clock3, Trash: Trash2 };
export type View = { section: Section; category?: string; label?: string };
interface Props {
  view: View;
  active: Prompt[];
  labels: string[];
  categories: Category[];
  go: (v: View) => void;
  onCategory: (c?: Category) => void;
  onSettings: () => void;
  bar: ReactNode;
  children: ReactNode;
}
const route = (v: View) =>
  v.label
    ? '#label/' + encodeURIComponent(v.label)
    : v.category
      ? '#category/' + v.category
      : '#' + encodeURIComponent(v.section);
export function Sidebar({
  view,
  active,
  labels,
  categories,
  go,
  onCategory,
  onSettings,
  bar,
  children,
}: Props) {
  const all = { section: 'All prompts' } as const;
  const action = (run: () => void) => ({
    onClick: (e: MouseEvent) => {
      e.preventDefault();
      run();
    },
  });
  const item = (v: View, label: string, icon: ReactNode, count?: number): SidebarLink => ({
    label,
    icon,
    count,
    href: route(v),
    props: action(() => go(v.label && view.label === v.label ? all : v)),
  });
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  function group(label: string, group: SidebarGroup): SidebarGroup {
    const Icon = closed[label] ? ChevronRight : ChevronDown;
    return {
      ...group,
      label: (
        <Button
          appearance="frameless"
          className="group-toggle"
          aria-expanded={!closed[label]}
          onClick={() => setClosed((prev) => ({ ...prev, [label]: !prev[label] }))}
        >
          {label}
          <Icon size={13} />
        </Button>
      ),
      items: closed[label] ? [] : group.items,
    };
  }
  const groups: SidebarGroup[] = [
    group('Library', {
      items: (Object.keys(sections) as Section[]).map((section) => {
        const Icon = sections[section];
        return item(
          { section },
          section,
          <Icon size={17} />,
          section === 'All prompts'
            ? active.length
            : section === 'Favorites'
              ? active.filter((p) => p.favorite).length
              : undefined,
        );
      }),
    }),
    group('Categories', {
      action: (
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label="New category"
          onClick={() => onCategory()}
        >
          <Plus size={16} />
        </Button>
      ),
      items: categories.map((c) => ({
        ...item(
          { ...all, category: c.id },
          c.name,
          <Folder size={17} style={{ color: c.color }} fill="currentColor" fillOpacity={0.14} />,
          active.filter((p) => p.category === c.id).length,
        ),
        action: (
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={'Edit ' + c.name}
            onClick={() => onCategory(c)}
          >
            <Ellipsis size={16} />
          </Button>
        ),
      })),
    }),
  ];
  if (labels.length)
    groups.push(
      group('Labels', {
        layout: 'chips',
        items: labels.map((l) => item({ ...all, label: l }, l, <Hash size={12} />)),
      }),
    );
  const brand = (
    <a className="brand" href={route(all)} {...action(() => go(all))}>
      <img src={logo} width="32" height="32" alt="" />
      Promptdeck
    </a>
  );
  return (
    <Navigation
      className="shell"
      placement="end"
      toggleLabel="Toggle navigation"
      breakpoint="md"
      collapseMode="hide"
      defaultCollapsed={preference('collapsed') === 'true'}
      onCollapsedChange={(value) => remember('collapsed', String(value))}
      label="Library"
      groups={groups}
      current={route(view)}
      header={brand}
      bar={
        <>
          <span className="inline-brand">
            {brand}
            <ChevronRight size={15} />
          </span>
          {bar}
        </>
      }
      parts={{
        bar: { className: 'bar', role: 'banner' },
        body: { className: 'workspace' },
      }}
      endGroups={[
        {
          items: [
            {
              href: '#settings',
              label: 'Settings',
              icon: <Settings2 size={17} />,
              props: action(onSettings),
            },
          ],
        },
      ]}
    >
      {children}
    </Navigation>
  );
}
