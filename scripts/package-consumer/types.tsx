import 'formafui/styles.css';
import 'formafui';
import 'formafui/theme.css';
import 'formafui/tokens.css';
import 'formafui/styles/base.css';
import {
  Button,
  ColumnManager,
  TableFrame,
  useColumns,
  useList,
  FilePicker,
  Pagination,
  Popover,
  type PopoverProps,
  SelectMenu,
  Tabs,
  ToastTrigger,
  ToastRegion,
  useAppearance,
  type TabItem,
} from 'formafui/react';
import { DatePicker, Gallery, PhoneInput, Slider, TagsInput } from 'formafui/react';
import { FormField, Input } from 'formafui/react/primitives';
import { Sidebar, Tree } from 'formafui/react/workspace';
import { NumberInput, Segmented, type SegmentedProps } from 'formafui/react/inputs';
import { Heatmap, Stat } from 'formafui/react/insights';
import { AlertDialog, Banner } from 'formafui/react/surfaces';
import { SourceMark, WorkSteps, type WorkStep } from 'formafui/react/rich';
import {
  clearProblem,
  enhance,
  notify,
  reportProblems,
  showProblem,
  standFor,
  type NotifyHandle,
  type ProblemOptions,
  type ValidatedControl,
} from 'formafui';
import { dialogBehaviors, enhanceWith, treeBehaviors } from 'formafui/behaviors';
import { daysText, enhanceHydrated, isLate, joinTags, splitTags } from 'formafui/hydrated';
import { isDark, saveAppearance, watchDark, type Appearance } from 'formafui/theme';
import { enhanceFilePicker } from 'formafui/file-picker';
import { useState } from 'react';
import { createList } from 'formafui/list';
import { createColumns } from 'formafui/columns';
import { notifyUndo } from 'formafui/undo';
import { pour, type AnswerEnd } from 'formafui/pour';

export function articles(table: HTMLTableElement, panel: HTMLElement) {
  const columns = createColumns(table, { panel, storageKey: 'articles', narrowHidden: ['reads'] });
  const list = createList({ filters: ['status'], sort: ['reads'], pageSizes: [10, 25] });
  const stop = list.connect();
  const before = list.selection;
  const dismiss: NotifyHandle = notifyUndo('Archived', {
    undo: async () => list.setSelection(before),
  });
  return () => {
    dismiss();
    stop();
    columns.destroy();
  };
}

export async function answers(box: HTMLElement, response: Response, signal: AbortSignal) {
  const end: AnswerEnd = await pour(box, response.body!, { signal });
  if (end === 'done') await pour(box, ['Twice', document.createElement('sup'), '.']);
}

const steps: WorkStep[] = [{ id: 1, label: 'Read the invoices', detail: '14', state: 'done' }];
export function Costs({ body }: { body: ReadableStream<Uint8Array> }) {
  async function* words() {
    yield 'Paid twice';
    yield <SourceMark count={1} name="Bank account" href="/bank/" content="Two payments" />;
  }
  const [stream] = useState(words);
  return (
    <>
      <WorkSteps
        state="done"
        steps={steps}
        answer={body}
        onAnswerEnd={({ reason }) => reason === 'failed'}
      />
      <WorkSteps state="waiting" steps={steps} answer={stream} onReply={(value) => value.trim()} />
    </>
  );
}

export function ArticleColumns() {
  const list = useList({ filters: ['status'], sort: ['reads'] });
  const columns = useColumns(['author', 'reads'], { narrowAt: 40 });
  return (
    <TableFrame selectionCount={list.selectedCount(200)}>
      <ColumnManager columns={columns} labels={{ author: 'Author', reads: 'Reads' }} />
    </TableFrame>
  );
}

const items: TabItem[] = [{ value: 'article', label: 'Article', content: 'Preview' }];
export const controls = (
  <>
    <Button variant="secondary">Cancel</Button>
    <FilePicker label="Cover image" multiple name="images" />
    <SelectMenu
      label="Edition"
      clearable
      options={[{ value: 'pico', label: 'Pico', description: 'Island edition', icon: 'file-text' }]}
    />
    <ToastTrigger targetId="save-notice" message="Story saved" tone="success">
      Save
    </ToastTrigger>
    <ToastRegion id="save-notice" />
    <Tabs label="View" items={items} onValueChange={(value) => value.toUpperCase()} />
    <Tabs label="Reports" items={items} hideList mount="lazy" value="article" />
    <Tabs label="Preview" items={items} mount="active" />
    <Popover
      modal
      triggerAsChild
      trigger={<Button>Reports</Button>}
      open={false}
      onOpenChange={(_, { reason }) => reason === 'outside'}
      parts={{ surface: { ref: (dialog) => void dialog?.open } }}
    />
    <Pagination
      current={2}
      count={10}
      onPageChange={(page) => page.toFixed()}
      loading={false}
      parts={{ next: { ref: (button) => void button?.disabled } }}
    />
    <Pagination
      current={2}
      count={10}
      href={(page) => '?page=' + page}
      disabled
      parts={{ next: { onClick: (event) => event.currentTarget.href } }}
    />
  </>
);

/** Wrappers can still supply the panel label themselves. */
export function Filters(props: Omit<PopoverProps, 'label'>) {
  return <Popover {...props} label="Filters" />;
}

export function Plan(props: Omit<SegmentedProps<'free' | 'pro'>, 'legend'>) {
  return <Segmented {...props} legend="Plan" />;
}

export function mount(region: HTMLElement, picker: HTMLElement) {
  const stopEnhancements = enhance(region);
  const stopPicker = enhanceFilePicker(picker);
  const closeToast = notify(region, 'Article saved');
  return () => {
    closeToast();
    stopPicker();
    stopEnhancements();
  };
}

export const workspace = (
  <Sidebar label="Desk" groups={[{ items: [{ label: 'Stories', href: '/stories' }] }]}>
    <Banner heading="Issue 12 is out." dismissible onDismiss={(event) => event.preventDefault()} />
    <Tree label="Files" items={[{ value: 'cover', label: 'Cover' }]} />
    <Stat label="Readers" value="48,210" trend={[1, 2, 3]} />
    <Heatmap title="Stories filed" measure="stories" start="2025-10-01" values={[1, null, 3]} />
    <PhoneInput label="Desk" countries={['PT', 'ES']} countryOrder={['PT']} defaultCountry="PT" />
    <PhoneInput label="Studio" countries={[{ code: 'PT', label: 'Portugal', prefix: '+351' }]} />
    <FormField label="Credit" error="Add a credit" required>
      <Input name="credit" />
    </FormField>
    <NumberInput aria-label="Pages" prefix={<b>p.</b>} min={1} />
    <Segmented
      legend="View"
      options={[{ value: 'list', label: 'List' }]}
      onValueChange={(value) => value.toUpperCase()}
    />
    <AlertDialog
      open
      onOpenChange={(open: boolean, { reason }) => open || reason === 'escape'}
      title="Delete?"
      description="This cannot be undone."
      confirmLabel="Delete"
      onConfirm={async () => {}}
    />
  </Sidebar>
);

export function partial(region: HTMLElement) {
  const theme: Appearance = 'system';
  saveAppearance(theme);
  const stopWatching: () => void = watchDark((dark: boolean) => dark !== isDark());
  stopWatching();
  const message: NotifyHandle = notify(region, 'Saving');
  message.update('Saved', { tone: 'success' });
  return enhanceWith([...dialogBehaviors, ...treeBehaviors], region);
}

/** Choices are the names that the app gives them, so its own setters fit without a cast. */
export function Choices() {
  const { appearance, setAppearance } = useAppearance();
  const [plan, setPlan] = useState<'free' | 'pro'>('free');
  const [filter, setFilter] = useState<'' | 'free' | 'pro'>('');
  const [several, setSeveral] = useState<('free' | 'pro')[]>(['free']);
  const [price, setPrice] = useState(20);
  const [range, setRange] = useState<[number, number]>([20, 40]);
  const plans = [
    { value: 'free' as const, label: 'Free' },
    { value: 'pro' as const, label: 'Pro' },
  ];
  const records = [{ value: 'dawn', title: 'Dawn', owner: 'Ana' }];
  return (
    <>
      <Segmented legend="Plan" options={plans} value={plan} onValueChange={setPlan} />
      <Segmented
        clearable
        legend="Filter"
        options={plans}
        value={filter}
        onValueChange={setFilter}
      />
      {/* @ts-expect-error Clearing the selection also reports the empty string. */}
      <Segmented clearable legend="Plan" options={plans} onValueChange={setPlan} />
      <Segmented
        legend="Mode"
        options={[
          { value: 'light', label: 'Light' },
          { value: 'system', label: 'System' },
        ]}
        value={appearance}
        onValueChange={setAppearance}
      />
      <SelectMenu label="Plan" options={plans} value={plan} onValueChange={setPlan} />
      <SelectMenu
        label="Plans"
        multiple
        options={plans}
        value={several}
        onValueChange={setSeveral}
      />
      <Slider label="Price" value={price} onValueChange={setPrice} />
      <Slider label="Prices" value={range} onValueChange={setRange} />
      <DatePicker label="From" size="sm" />
      <Input aria-label="Name" size="sm" />
      <Input aria-label="Name" controlSize="sm" />
      <Input aria-label="Code" size={6} style={{ '--fui-control-radius': '1rem' }} />
      <TagsInput label="Topics" size="sm" />
      {/* @ts-expect-error It fills its container, as other fields for text do. */}
      <TagsInput label="Topics" fullWidth />
      <Gallery
        label="Records"
        items={records}
        renderBody={({ owner }) => owner.toUpperCase()}
        onItemsChange={(next) => next.map(({ owner }) => owner)}
      />
      {/* @ts-expect-error A record needs a value. */}
      <Gallery label="Records" items={[{ title: 'Dawn' }]} />
    </>
  );
}

export function listen() {
  document.addEventListener('fui:tab-change', (event) => event.detail.value.toUpperCase());
  window.addEventListener('fui:open-change', (event) => event.detail.reason === 'outside');
  document.addEventListener('fui:table-sort', ({ detail }) => {
    const direction: 'ascending' | 'descending' = detail.direction;
    return [detail.column.toFixed(), detail.key?.trim(), direction];
  });
  document.addEventListener('fui:transform', ({ detail }) => {
    detail.respondWith(async () => detail.file);
    // @ts-expect-error A transform can return a File, never its name.
    detail.respondWith(detail.file.name);
  });
  document.addEventListener('fui:upload', ({ detail }) => {
    detail.progress(0.5);
    detail.done(detail.file.name);
  });
}

export function form(root: Element, field: ValidatedControl, face: HTMLElement) {
  const options: ProblemOptions = { within: root, focus: false };
  const text: string = showProblem(field, options);
  clearProblem(field);
  const valid: boolean = reportProblems(root);
  const dates: string = daysText(['2026-03-01'] as const, undefined, true);
  const tags: string[] = splitTags(joinTags([text, dates] as const));
  const stop: () => void = enhanceHydrated([], root);
  const remove: () => void = enhanceFilePicker(root);
  const restore: () => void = standFor(field, face);
  // @ts-expect-error A generic element has no validity state.
  showProblem(root);
  return { valid, tags, late: isLate(root), stop, remove, restore };
}
