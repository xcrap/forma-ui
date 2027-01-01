'use client';

import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type CSSProperties,
  type FocusEvent,
  type RefObject,
  type ReactNode,
} from 'react';
import {
  autocompleteBehaviors,
  calendarBehaviors,
  colorPickerBehaviors,
  datePickerBehaviors,
  datetimePickerBehaviors,
  fileUploadBehaviors,
  otpInputBehaviors,
  phoneInputBehaviors,
  pillboxBehaviors,
  signatureBehaviors,
  tagsInputBehaviors,
  timePickerBehaviors,
  type BehaviorList,
} from 'formafui/behaviors';
import { mediaTime } from 'formafui/words';
import {
  daysText,
  exampleOf,
  isoText,
  joinTags,
  lettersOf,
  sizeOf,
  splitTags,
} from 'formafui/hydrated';
import { reportValue, textOf } from './choice.js';
import type { IconName } from './essentials/icon-names.js';
import { styleOptions, takeLooks, type FieldLooks } from './essentials/options.js';
import { keepOptions, NativeBox } from './native-choice.js';
import { useLanguage, type DateFormat } from './language.js';
import { join, type Parts } from './parts.js';
import type { ComponentSize, Tone } from './primitives.js';
import { useBehavior } from './use-behavior.js';
import { useEvents } from './use-events.js';
import { useOpenState, type OpenStateProps } from './use-open-state.js';
import { useWords } from './words.js';

/** `className` and `style` go to the outer element, and everything else goes to the input. */
type InputFieldProps = Omit<ComponentProps<'input'>, 'children' | 'type' | 'size'> & {
  /** Leave it out only inside a FormField, which brings its own label. */
  label?: ReactNode;
};

/** Listen to an event of the core without a new subscription on every render. */
function useEvent<Detail>(
  root: RefObject<HTMLElement | null>,
  name: string,
  handler?: (detail: Detail) => void,
) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const element = root.current;
    const listen = (event: Event) => latest.current?.((event as CustomEvent<Detail>).detail);
    element?.addEventListener(name, listen);
    return () => element?.removeEventListener(name, listen);
  }, [root, name]);
}

export type AutocompleteSuggestion =
  | string
  | {
      value: string;
      label: string;
      description?: string | undefined;
      icon?: IconName | undefined;
      /** The two letters of a country, for its flag. */
      flag?: string | undefined;
      /** The address of a small round picture. An empty one shows the first letter. */
      image?: string | undefined;
      /** Neighbors with the same group stand under its name. */
      group?: string | undefined;
      /** Other words that find it. */
      keywords?: string | undefined;
      /** It stays in the list, faint, and cannot be chosen. */
      disabled?: boolean | undefined;
    };
export type AutocompleteProps = InputFieldProps &
  Omit<FieldLooks, 'fullWidth'> & {
    suggestions: readonly AutocompleteSuggestion[];
    minQueryLength?: number | undefined;
    /** `false` when the server filters: listen to `onChange` and pass new suggestions. */
    filter?: boolean | undefined;
    /** What is in the field, typed or chosen. */
    onValueChange?: ((value: string) => void) | undefined;
    /** Called when a suggestion is chosen from the list. */
    onSelectSuggestion?: ((suggestion: { value: string; label: string }) => void) | undefined;
    /** Offers to add what was typed when no suggestion has that name. */
    onCreate?: ((value: string) => void) | undefined;
    /** Show that suggestions are on their way. */
    loading?: boolean | undefined;
    /** Shown when nothing matches. Without it the list closes, because any text can be right. */
    emptyLabel?: string | undefined;
    parts?: Parts<{ root: 'div'; label: 'label'; input: 'input' }> | undefined;
  };

/** Another letter is no reason to go through thousands of suggestions again. */
const useSuggestions = (suggestions: readonly AutocompleteSuggestion[] = []) =>
  useMemo(
    () =>
      suggestions.map((item) =>
        typeof item === 'string' ? (
          <option key={item} value={item} />
        ) : (
          <option
            key={item.value}
            value={item.value}
            label={item.label}
            disabled={item.disabled}
            data-description={item.description}
            data-icon={item.icon}
            data-flag={item.flag}
            data-image={item.image}
            data-group={item.group}
            data-keywords={item.keywords}
          />
        ),
      ),
    [suggestions],
  );

export function Autocomplete({
  label,
  suggestions,
  id,
  minQueryLength,
  filter = true,
  onChange,
  onValueChange,
  onSelectSuggestion,
  onCreate,
  loading,
  emptyLabel,
  className,
  style,
  parts,
  ...props
}: AutocompleteProps) {
  const [looks, input] = takeLooks(props);
  const generated = useId();
  const control = id ?? generated;
  const list = control + '-suggestions';
  const root = useBehavior<HTMLDivElement>(autocompleteBehaviors, {
    structure: [list, Boolean(onCreate)].join(':'),
    refresh: true,
  });
  const options = useSuggestions(suggestions);
  useEvent(root, 'fui:autocomplete-select', onSelectSuggestion);
  useEvent(root, 'fui:create', onCreate && (({ value }: { value: string }) => onCreate(value)));
  return (
    <div
      {...parts?.root}
      className={className}
      style={style}
      {...looks}
      {...styleOptions({ create: Boolean(onCreate), filter: filter ? undefined : 'none' })}
      data-fui="autocomplete"
      data-min-query={minQueryLength}
      data-loading={loading ? '' : undefined}
      data-empty-label={emptyLabel}
      ref={root}
    >
      {label != null && (
        <label {...parts?.label} htmlFor={control}>
          {label}
        </label>
      )}
      <input
        {...join(parts?.input, {
          ...input,
          onChange: reportValue(onChange, onValueChange, textOf),
        })}
        type="text"
        data-fui="input"
        id={control}
        list={list}
      />
      <datalist id={list}>{options}</datalist>
    </div>
  );
}

/**
 * A day or a pair of days. "today", "last-7", "this-quarter", "year-to-date" and such count from
 * today, and so can `end`. In a field with a time, a day alone keeps the time that is there.
 */
export type TimePreset = { label: string; value: string; end?: string | undefined };

/** Something to say about days: a price, a mark, or why they cannot be chosen. */
export type DayNote = {
  /** The day, or the first one of several with `until`. YYYY-MM-DD. */
  date?: string | undefined;
  until?: string | undefined;
  /** Days of the week instead, from 0 for Sunday to 6. */
  weekday?: number | readonly number[] | undefined;
  /** Read out with the day, and shown while the pointer or the focus is on it. */
  note: string;
  /** A few characters under the number, such as a price. Without them the day gets a mark. */
  short?: string | undefined;
  disabled?: boolean | undefined;
  tone?: Tone | undefined;
};

/** The size and the look of a field that is only as wide as what it can hold. */
type FieldLook = {
  size?: ComponentSize | undefined;
  tone?: Tone | undefined;
  appearance?: 'outline' | 'soft' | 'underline' | 'ghost' | undefined;
  /** Take all the width there is. Otherwise the field is as wide as its longest value. */
  fullWidth?: boolean | undefined;
};
const fieldLook = ({
  size,
  tone,
  appearance,
  fullWidth,
}: Omit<FieldLook, 'appearance'> & { appearance?: string | undefined }) =>
  styleOptions({ size, tone, appearance, 'full-width': fullWidth });

type InputProps = Omit<ComponentProps<'input'>, 'children' | 'type' | 'size'>;
type TemporalParts = {
  root: 'div';
  fields: 'div';
  label: 'label';
  input: 'input';
  presets: 'div';
  preset: 'button';
};
export type TemporalFieldProps = InputFieldProps &
  FieldLook & {
    /** The second field of a range. */
    end?: ({ label: ReactNode } & InputProps) | undefined;
    /** The new value, once for a whole range. It is empty when nothing is chosen. */
    onValueChange?: ((value: string, end?: string) => void) | undefined;
    presets?: readonly TimePreset[] | undefined;
    /** The name of the group of presets. */
    presetsLabel?: string | undefined;
    /**
     * `iso` shows and reads 2026-08-30, with 24 hours, whatever the system of the visitor does. The
     * value stays the same. `<Words dateFormat>` sets it for all of them, and `system` goes back.
     */
    format?: DateFormat | undefined;
    parts?: Parts<TemporalParts> | undefined;
  };

type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
type MonthProps = {
  /** "auto" follows the language of the page. */
  weekStartsOn?: Weekday | 'auto' | undefined;
  weekNumbers?: boolean | undefined;
  /** Two months side by side, where there is room for both. */
  months?: 1 | 2 | undefined;
  /** Begin with the years, for a date of birth. */
  startView?: 'days' | 'years' | undefined;
  days?: readonly DayNote[] | undefined;
  /** A range of nights: it may end on a day whose own night is taken, and says how many there are. */
  nights?: boolean | undefined;
  /** The shortest range, with both of its end days counted. With `nights`, the fewest nights. */
  minDays?: number | undefined;
  /** The longest range, counted in the same way. */
  maxDays?: number | undefined;
  /** Another month is on show, as YYYY-MM. */
  onMonthChange?: ((month: string) => void) | undefined;
};
type PickerProps = OpenStateProps & {
  /** A button in the panel for today. In a range of dates it only goes there. */
  today?: boolean | undefined;
};
type TimeProps = {
  /** The clock in the panel. By default the one of the field, which the visitor's system sets. */
  hourCycle?: 12 | 24 | undefined;
};

export type CalendarProps = Omit<TemporalFieldProps, 'appearance' | 'parts'> &
  MonthProps & {
    parts?: Parts<TemporalParts & { month: 'div' }> | undefined;
    /** "framed" puts the month on a sheet of its own. The others are looks of the field. */
    appearance?: FieldLook['appearance'] | 'framed' | undefined;
  };
export type DatePickerProps = TemporalFieldProps &
  MonthProps &
  PickerProps & {
    /** One button for a toolbar, with the days in words, in the place of the fields. */
    layout?: 'button' | undefined;
    /** What stands before the days in that button. */
    buttonLabel?: string | undefined;
    /** What that button says while nothing is chosen. */
    emptyLabel?: string | undefined;
    /** Show the presets in the panel. */
    presetsIn?: 'page' | 'panel' | undefined;
    /**
     * One text for both days, which reads "3 jun - 10 jul" or "last 7 days" in the page's language and
     * in English. Name other languages that people write in, such as "pt" or "pt es".
     */
    typed?: boolean | string | undefined;
    /** The label of that text. By default it has the labels of both fields. */
    typedLabel?: ReactNode;
  };
export type DatetimePickerProps = TemporalFieldProps &
  Omit<MonthProps, 'nights' | 'months'> &
  PickerProps &
  TimeProps;
export type TimePickerProps = TemporalFieldProps &
  Omit<PickerProps, 'today'> &
  TimeProps & {
    /** The end of a range can be on the next day, as in opening hours from 18:00 to 02:00. */
    overnight?: boolean | undefined;
  };

type TemporalKind = 'calendar' | 'date-picker' | 'datetime-picker' | 'time-picker';

function TemporalField({
  kind,
  behaviors,
  presets,
  presetsLabel,
  presetsIn,
  weekStartsOn,
  weekNumbers,
  months,
  startView,
  nights,
  minDays,
  maxDays,
  days,
  onMonthChange,
  today,
  hourCycle,
  overnight,
  layout,
  buttonLabel,
  emptyLabel,
  format,
  typed,
  typedLabel,
  size,
  tone,
  appearance,
  fullWidth,
  label,
  id,
  end,
  onChange,
  onValueChange,
  open,
  defaultOpen,
  onOpenChange,
  className,
  style,
  parts,
  ...props
}: Omit<DatePickerProps, 'appearance' | 'parts'> &
  Pick<CalendarProps, 'appearance' | 'parts'> &
  Pick<TimePickerProps, 'overnight'> &
  TimeProps & { kind: TemporalKind; behaviors: BehaviorList }) {
  const say = useWords(kind);
  const { lang = 'en', dateFormat } = useLanguage();
  const written = format ?? dateFormat;
  const iso = written === 'iso';
  // A button says the days in its own words.
  const reads = layout !== 'button' && (typed ? 'words' : iso && 'figures');
  const structure = JSON.stringify([
    written,
    reads,
    typed,
    Boolean(end),
    weekStartsOn,
    weekNumbers,
    months,
    startView,
    nights,
    today,
    hourCycle,
    layout,
    presetsIn,
    presets,
  ]);
  const root = useBehavior<HTMLDivElement>(behaviors, {
    structure,
    refresh: true,
    event: 'fui:month-change',
    onEvent: (event: CustomEvent<{ month: string }>) => onMonthChange?.(event.detail.month),
  });
  useOpenState(root, { open, defaultOpen, onOpenChange }, structure);
  // A range changes both of its fields in one go, and is told once. Until the page has answered, the
  // fields keep what is in them, or React would put back the old value in the middle of a date.
  const changed = useRef<string[]>(undefined);
  const [kept, keep] = useState<string[]>();
  const holds = (props.value ?? end?.value) != null;
  function note() {
    if (!onValueChange) return;
    if (!changed.current)
      queueMicrotask(() => {
        const [start = '', last] = changed.current ?? [];
        changed.current = undefined;
        keep(undefined);
        onValueChange(start, last);
      });
    const fields = root.current?.querySelectorAll<HTMLInputElement>(`input[type="${type}"]`);
    changed.current = Array.from(fields ?? [], ({ value }) => value);
    if (holds) keep(changed.current);
  }
  /** What a field of the page holds, or what somebody has just put there. */
  const valueOf = (value: InputProps['value'], at: number) =>
    value == null ? {} : { value: kept?.[at] ?? value };
  const generated = useId();
  const control = id ?? generated;
  const endId = end?.id ?? control + '-end';
  const type =
    kind === 'time-picker' ? 'time' : kind === 'datetime-picker' ? 'datetime-local' : 'date';
  const { label: endLabel, onChange: onEndChange, ...endProps } = end ?? {};
  const last = {
    min: props.min,
    max: props.max,
    step: props.step,
    disabled: props.disabled,
    readOnly: props.readOnly,
    form: props.form,
    ...endProps,
  };
  const both = end && reads === 'words';
  const labelId = parts?.label?.id ?? (reads ? control + '-label' : undefined);
  /** The text in front of a field, or of both. Its script goes on from what the server has written. */
  function textOf(fields: InputProps[], names: InputProps) {
    const [first = {}] = fields;
    const values = fields.map((field) => String(field.value ?? field.defaultValue ?? ''));
    return (
      <input
        {...join(names, {
          className: parts?.input?.className,
          style: parts?.input?.style,
          'aria-describedby': first['aria-describedby'],
          autoFocus: first.autoFocus,
          disabled: fields.every((field) => field.disabled),
          readOnly: fields.some((field) => field.readOnly),
          form: first.form,
          placeholder:
            first.placeholder ??
            (reads === 'words'
              ? exampleOf(fields.length, lang, iso, say)
              : lettersOf(type, first.step, say)),
          defaultValue: reads === 'words' ? daysText(values, lang, iso) : isoText(values[0]),
        })}
        // A browser can write a month another way than the server does.
        suppressHydrationWarning
        type="text"
        inputMode={reads === 'words' ? 'text' : 'numeric'}
        size={reads === 'words' ? sizeOf(fields.length, lang, iso) : undefined}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        data-fui="input"
        data-part="date-text"
      />
    );
  }
  return (
    <div
      className={className}
      style={style}
      {...parts?.root}
      ref={root}
      data-fui={kind}
      {...fieldLook({ size, tone, appearance, fullWidth })}
      {...styleOptions({
        layout,
        label: buttonLabel,
        'empty-label': emptyLabel,
        presets: presetsIn === 'panel' && presetsIn,
        'week-start': weekStartsOn,
        'week-numbers': weekNumbers,
        months: months === 2 && months,
        'start-view': startView === 'years' && startView,
        range: (nights && 'nights') || (overnight && 'overnight'),
        'min-days': minDays,
        'max-days': maxDays,
        today,
        'hour-cycle': hourCycle,
        format: written,
        typed: reads === 'words' && typed,
      })}
    >
      <div {...parts?.fields} data-part="fields">
        <div>
          {label != null && (
            <label {...parts?.label} id={labelId} htmlFor={control}>
              {label}
            </label>
          )}
          <input
            {...join(parts?.input, {
              ...props,
              ...valueOf(props.value, 0),
              onChange(event: ChangeEvent<HTMLInputElement>) {
                onChange?.(event);
                note();
              },
            })}
            data-fui="input"
            id={control}
            type={type}
          />
          {reads &&
            !both &&
            textOf([props], {
              'aria-label': props['aria-label'],
              'aria-labelledby':
                props['aria-labelledby'] ??
                (label != null && !props['aria-label'] ? labelId : undefined),
            })}
        </div>
        {end && (
          <div>
            <label {...parts?.label} id={reads ? endId + '-label' : undefined} htmlFor={endId}>
              {endLabel}
            </label>
            <input
              {...join(parts?.input, {
                ...last,
                ...valueOf(end.value, 1),
                onChange(event: ChangeEvent<HTMLInputElement>) {
                  onEndChange?.(event);
                  note();
                },
              })}
              data-fui="input"
              type={type}
              id={endId}
            />
            {reads && !both && textOf([last], { 'aria-labelledby': endId + '-label' })}
          </div>
        )}
        {both && (
          <div data-part="typed">
            {(typedLabel ?? label) != null && (
              <label {...parts?.label} id={undefined} htmlFor={control + '-text'}>
                {typedLabel ?? (
                  <>
                    {label} – {endLabel}
                  </>
                )}
              </label>
            )}
            {textOf([props, last], { id: control + '-text', 'aria-label': props['aria-label'] })}
          </div>
        )}
      </div>
      {presets && presets.length > 0 && (
        <div
          {...parts?.presets}
          data-part="presets"
          role="group"
          aria-label={presetsLabel ?? say('presetsLabel')}
        >
          {presets.map((preset) => (
            <button
              {...parts?.preset}
              key={preset.label}
              type="button"
              data-preset={preset.value}
              data-end={preset.end}
              disabled={props.disabled || props.readOnly}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
      {kind === 'calendar' && <div {...parts?.month} data-part="month" />}
      {days && days.length > 0 && (
        <ul role="list" data-part="day-notes">
          {days.map(({ date, until, weekday, note: text, short, disabled, tone: ink }) => (
            <li
              key={[date, weekday, text].join()}
              {...styleOptions({
                date,
                until,
                weekday: weekday === undefined ? undefined : [weekday].flat().join(' '),
                short,
                disabled,
                tone: ink,
              })}
            >
              {text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Calendar(props: CalendarProps) {
  return <TemporalField {...props} kind="calendar" behaviors={calendarBehaviors} />;
}
export function DatePicker(props: DatePickerProps) {
  return <TemporalField {...props} kind="date-picker" behaviors={datePickerBehaviors} />;
}
export function DatetimePicker(props: DatetimePickerProps) {
  return <TemporalField {...props} kind="datetime-picker" behaviors={datetimePickerBehaviors} />;
}
export function TimePicker(props: TimePickerProps) {
  return <TemporalField {...props} kind="time-picker" behaviors={timePickerBehaviors} />;
}

export interface ColorSwatch {
  value: string;
  label: string;
}
export type ColorPickerProps = Omit<InputFieldProps, 'value' | 'defaultValue'> &
  FieldLook & {
    swatches?: readonly ColorSwatch[] | undefined;
    hexLabel?: string | undefined;
    showSwatchLabels?: boolean | undefined;
    /** Where the mixer is: in a panel over the page, folded under the value, or open there. */
    mixer?: 'collapsed' | 'expanded' | 'popover' | undefined;
    /** How the value is written. All of CSS can be typed, whichever it is. */
    format?: 'hex' | 'rgb' | 'oklch' | undefined;
    /**
     * Adds an opacity from 0 to 100, as a field of its own in the form. It starts at `defaultValue`
     * and not at an opacity in `value`.
     */
    alpha?:
      | { name?: string | undefined; defaultValue?: number | undefined; label?: string | undefined }
      | boolean
      | undefined;
    /** Says in words how well the color reads on this one. */
    contrastWith?: string | undefined;
    /** The color in its format, with its opacity. It can go back into `value` as it is. */
    onValueChange?: ((value: string) => void) | undefined;
    /** `#rrggbb`, or what `onValueChange` has handed out. */
    value?: string | undefined;
    defaultValue?: string | undefined;
    /** Adds a button after the swatches. Keep the color it hands you in `swatches`. */
    onSwatchAdd?: ((value: string) => void) | undefined;
    parts?:
      | Parts<{
          root: 'div';
          label: 'label';
          'color-fields': 'div';
          input: 'input';
          hex: 'input';
          swatches: 'div';
          swatch: 'button';
        }>
      | undefined;
  };

export function ColorPicker({
  label,
  id,
  swatches = [],
  hexLabel,
  showSwatchLabels,
  mixer,
  format,
  alpha,
  contrastWith,
  value,
  defaultValue,
  onChange,
  onValueChange,
  onSwatchAdd,
  size,
  tone,
  appearance,
  fullWidth,
  className,
  style,
  parts,
  ...props
}: ColorPickerProps) {
  const generated = useId();
  const control = id ?? generated;
  const say = useWords('color-picker');
  const root = useBehavior<HTMLDivElement>(colorPickerBehaviors, {
    structure: [mixer, Boolean(alpha), Boolean(onSwatchAdd)].join(),
    refresh: true,
  });
  // The native input only knows #rrggbb, so this has what is behind every color handed out.
  const [known] = useState(
    () => new Map<string, { color: string; opacity?: string | undefined }>(),
  );
  const written = useRef<string>(undefined);
  const native = () => root.current?.querySelector<HTMLInputElement>('input[type="color"]');
  const nativeOf = (color?: string) =>
    color &&
    (known.get(color)?.color ?? (/^#[\da-f]{8}$/i.test(color) ? color.slice(0, 7) : color));
  useEvents(root, {
    'fui:color-change': (event) => {
      written.current = event.detail.value;
      const slider = root.current!.querySelector<HTMLInputElement>('[data-part="alpha"]');
      known.set(event.detail.value, { color: native()!.value, opacity: slider?.value });
    },
    'fui:swatch-add': (event) => {
      if (!onSwatchAdd) return;
      event.preventDefault();
      onSwatchAdd(event.detail.value);
    },
  });
  // From React's own event, or React puts the old value back before the page has rendered.
  function report() {
    onValueChange?.(written.current ?? native()!.value);
    // The page can refuse a color, and then the core has to look again.
    queueMicrotask(() => root.current?.dispatchEvent(new Event('fui:refresh')));
  }
  const plain = !alpha && (format === undefined || format === 'hex');
  const opacity = typeof alpha === 'object' ? alpha : {};
  return (
    <div
      {...parts?.root}
      className={className}
      style={style}
      ref={root}
      data-fui="color-picker"
      {...fieldLook({ size, tone, appearance, fullWidth })}
      data-mixer={mixer}
      data-format={format}
      data-contrast={contrastWith}
      data-swatch-add={onSwatchAdd ? '' : undefined}
    >
      {label != null && (
        <label {...parts?.label} htmlFor={control}>
          {label}
        </label>
      )}
      <div {...parts?.['color-fields']} data-part="color-fields">
        <input
          {...join(parts?.input, {
            ...props,
            value: nativeOf(value),
            defaultValue: nativeOf(defaultValue),
            onChange(event: ChangeEvent<HTMLInputElement>) {
              onChange?.(event);
              report();
            },
          })}
          id={control}
          type="color"
        />
        <input
          {...parts?.hex}
          data-fui="input"
          data-part="hex"
          aria-label={hexLabel ?? say('hexLabel')}
          type="text"
          spellCheck={false}
          pattern={plain ? '#[0-9a-fA-F]{6}' : undefined}
          required
          disabled={props.disabled}
          readOnly={props.readOnly}
          defaultValue={value ?? defaultValue ?? '#000000'}
          form={props.form}
        />
      </div>
      {alpha && (
        <input
          type="range"
          data-part="alpha"
          name={opacity.name}
          // A color that the page holds keeps its opacity when the form is reset.
          defaultValue={known.get(value ?? '')?.opacity ?? opacity.defaultValue ?? 100}
          onChange={report}
          aria-label={opacity.label ?? say('alphaLabel')}
          disabled={props.disabled || props.readOnly}
          form={props.form}
        />
      )}
      {(swatches.length > 0 || onSwatchAdd) && (
        <div
          {...parts?.swatches}
          data-part="swatches"
          data-labels={showSwatchLabels ? '' : undefined}
        >
          {swatches.map(({ value, label: name }) => (
            <button
              {...parts?.swatch}
              key={value}
              type="button"
              aria-label={name}
              data-color={value}
              style={{ ...parts?.swatch?.style, '--swatch': value } as CSSProperties}
              disabled={props.disabled || props.readOnly}
            >
              {showSwatchLabels ? name : undefined}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export type OtpInputProps = InputFieldProps &
  Omit<FieldLooks, 'appearance'> & {
    length?: number | undefined;
    /** How the characters stand together, such as `[3, 3]`. */
    groups?: readonly number[] | undefined;
    onValueChange?: ((value: string) => void) | undefined;
    /** Called with the code once every place is filled. */
    onComplete?: ((code: string) => void) | undefined;
    format?: 'numeric' | 'alphanumeric' | undefined;
    masked?: boolean | undefined;
    appearance?: 'boxed' | 'soft' | 'underline' | undefined;
    parts?: Parts<{ root: 'div'; label: 'label'; code: 'div'; input: 'input' }> | undefined;
  };

export function OtpInput({
  id,
  label,
  length = 6,
  format = 'numeric',
  masked,
  groups,
  onChange,
  onValueChange,
  onComplete,
  appearance,
  className,
  style,
  parts,
  ...props
}: OtpInputProps) {
  const [looks, input] = takeLooks(props);
  const generated = useId();
  const control = id ?? generated;
  const root = useBehavior<HTMLDivElement>(otpInputBehaviors, {
    structure: [length, groups].join(':'),
    refresh: true,
  });
  useEvent(root, 'fui:complete', onComplete && (({ code }: { code: string }) => onComplete(code)));
  return (
    <div
      {...parts?.root}
      className={className}
      style={style}
      {...looks}
      data-fui="otp-input"
      data-appearance={appearance}
      data-groups={groups?.join(' ')}
      ref={root}
    >
      {label != null && (
        <label {...parts?.label} htmlFor={control}>
          {label}
        </label>
      )}
      <div {...parts?.code} data-part="code">
        <input
          {...join(parts?.input, {
            inputMode: format === 'numeric' ? 'numeric' : 'text',
            autoComplete: 'one-time-code',
            pattern: (format === 'numeric' ? '[0-9]' : '[A-Za-z0-9]') + '{' + length + '}',
            maxLength: length,
            size: length,
            spellCheck: false,
            ...input,
            onChange: reportValue(onChange, onValueChange, textOf),
          })}
          data-fui="input"
          id={control}
          type={masked ? 'password' : 'text'}
        />
      </div>
    </div>
  );
}

/** A country of a list that you write yourself. */
export interface DialingCountry {
  code: string;
  label: string;
  prefix: string;
  nationalPrefix?: string | undefined;
}
export type PhoneInputProps = InputFieldProps &
  Omit<FieldLooks, 'fullWidth'> & {
    /**
     * The countries to choose from, as ISO codes: `['PT', 'ES']`. Without it, all of them. With
     * objects you write the list yourself, and the field shows the number in E.164.
     */
    countries?: readonly string[] | readonly DialingCountry[] | undefined;
    /** These countries come first in the list. */
    countryOrder?: readonly string[] | undefined;
    /** The number in E.164, `+351912345678`, or what was typed as long as it is no whole number. */
    onValueChange?: ((value: string) => void) | undefined;
    /** The `code` of the country. The calling code of a number that is typed wins over it. */
    country?: string | undefined;
    defaultCountry?: string | undefined;
    /** Another country was chosen, or came with the calling code of the number. */
    onCountryChange?: ((country: string) => void) | undefined;
    layout?: 'separate' | 'joined' | undefined;
    countryLabel?: string | undefined;
    parts?:
      | Parts<{
          root: 'div';
          label: 'label';
          'phone-fields': 'div';
          select: 'select';
          input: 'input';
        }>
      | undefined;
  };

const listOf = (codes?: readonly string[]) => codes?.join(' ');

export function PhoneInput({
  id,
  label,
  countries,
  countryOrder,
  country,
  defaultCountry,
  onCountryChange,
  onChange,
  onValueChange,
  value,
  defaultValue,
  layout,
  countryLabel,
  className,
  style,
  parts,
  ...props
}: PhoneInputProps) {
  const [looks, input] = takeLooks(props);
  const generated = useId();
  const control = id ?? generated;
  const say = useWords('phone-input');
  const [, recheck] = useReducer((count: number) => count + 1, 0);
  const written = countries?.filter((one) => typeof one === 'object');
  const own = !written?.length;
  // The number that the field and the page agree on.
  const known = useRef(value);
  const root = useBehavior<HTMLDivElement>(phoneInputBehaviors, {
    event: 'fui:country-change',
    onEvent: (event: CustomEvent<{ country: string }>) => {
      // What the parent has set is no news to it.
      if (event.detail.country === country) return;
      onCountryChange?.(event.detail.country);
      // The list has changed already. Put it back unless the parent agrees.
      if (country !== undefined) recheck();
    },
    structure: own,
    refresh: true,
  });
  useEvent(root, 'fui:phone-change', (detail: { value: string }) => {
    known.current = detail.value;
    onValueChange?.(detail.value);
    if (value !== undefined) recheck();
  });
  // Not as the `value` of the list, which React would put back before the parent has answered.
  useLayoutEffect(() => {
    if (country === undefined) return;
    if (own) root.current!.dataset.country = country;
    else {
      const select = root.current!.querySelector('select')!;
      select.value = country;
      keepOptions(select, country);
    }
  });
  // Not as the `value` of the field, because React would warn when `countries` become another kind.
  useLayoutEffect(() => {
    if (value === undefined) return;
    const field = root.current!.querySelector<HTMLInputElement>('input[type="tel"]')!;
    // With a list of ours it shows the number in groups, so only another number is written.
    if (own ? value !== known.current : field.value !== String(value)) field.value = String(value);
    known.current = value;
  });
  const report = reportValue(onChange, onValueChange, textOf);
  return (
    <div
      {...parts?.root}
      className={className}
      style={style}
      {...looks}
      {...(own && {
        'data-country': country ?? defaultCountry,
        // Then a form reset leaves the country as it is.
        'data-controlled': country === undefined ? undefined : '',
        'data-countries': listOf(countries as readonly string[] | undefined),
        'data-country-order': listOf(countryOrder),
        'data-country-label': countryLabel,
      })}
      ref={root}
      data-fui="phone-input"
      data-layout={layout}
    >
      {label != null && (
        <label {...parts?.label} htmlFor={control}>
          {label}
        </label>
      )}
      <div {...parts?.['phone-fields']} data-part="phone-fields">
        {written && !own && (
          <div data-part="country" data-fui="select-menu">
            <select
              {...parts?.select}
              data-fui="select"
              aria-label={countryLabel ?? say('countryLabel')}
              defaultValue={country ?? defaultCountry}
              disabled={props.disabled || props.readOnly}
              form={props.form}
            >
              {written.map(({ code, label, prefix, nationalPrefix }) => (
                <option
                  key={code}
                  value={code}
                  data-prefix={prefix}
                  data-national-prefix={nationalPrefix}
                >
                  {label} {prefix}
                </option>
              ))}
            </select>
          </div>
        )}
        <input
          {...join(parts?.input, {
            autoComplete: 'tel',
            pattern: own ? undefined : '\\+[1-9][0-9]{1,14}',
            ...input,
            defaultValue: value ?? defaultValue,
            onChange: own
              ? onChange
              : (event: ChangeEvent<HTMLInputElement>) => {
                  report?.(event);
                  // Put the old number back unless the parent agrees.
                  if (value !== undefined) recheck();
                },
          })}
          data-fui="input"
          type="tel"
          id={control}
        />
      </div>
    </div>
  );
}

export interface PillboxOption<Value extends string = string> {
  value: Value;
  label: string;
  disabled?: boolean | undefined;
}
export type PillboxProps<Value extends string = string> = Omit<
  ComponentProps<'fieldset'>,
  'children' | 'defaultValue' | 'onChange'
> & {
  size?: FieldLooks['controlSize'] | undefined;
  tone?: FieldLooks['tone'] | undefined;
  /** Leave it out only inside a FormField, which brings its own label. */
  label?: ReactNode;
  options: readonly PillboxOption<Value>[];
  summary?: string | undefined;
  searchLabel?: string | undefined;
  emptyLabel?: string | undefined;
  appearance?: 'solid' | 'outline' | undefined;
  maxSelections?: number | undefined;
  /** At least one has to be chosen. */
  required?: boolean | undefined;
  value?: readonly Value[] | undefined;
  defaultValue?: readonly Value[] | undefined;
  onValueChange?: ((values: Value[]) => void) | undefined;
  parts?:
    | Parts<{
        legend: 'legend';
        pills: 'div';
        details: 'details';
        summary: 'summary';
        choices: 'div';
        option: 'label';
        input: 'input';
      }>
    | undefined;
};

export function Pillbox<Value extends string = string>({
  label,
  options,
  name,
  value,
  defaultValue = [],
  onValueChange,
  summary,
  maxSelections,
  required,
  searchLabel,
  emptyLabel,
  appearance,
  size,
  tone,
  form,
  parts,
  ref,
  ...props
}: PillboxProps<Value>) {
  const say = useWords('pillbox');
  const root = useBehavior<HTMLFieldSetElement>(pillboxBehaviors, {
    structure: options.length > 0,
    refresh: true,
  });
  useImperativeHandle(ref, () => root.current!, [root]);
  return (
    <fieldset
      {...props}
      {...styleOptions({ size, tone, required })}
      form={form}
      data-fui="pillbox"
      ref={root}
      data-limit={maxSelections}
      data-appearance={appearance}
      data-search-label={searchLabel}
      data-empty-label={emptyLabel}
    >
      {label != null && <legend {...parts?.legend}>{label}</legend>}
      <details {...parts?.details}>
        <summary {...parts?.summary}>{summary ?? say('summaryLabel')}</summary>
        <div {...parts?.choices} data-part="choices">
          {options.map((option) => (
            <label {...parts?.option} key={option.value}>
              <NativeBox
                {...join(parts?.input, {
                  onChange() {
                    if (root.current)
                      onValueChange?.(
                        Array.from(
                          root.current.querySelectorAll<HTMLInputElement>('input:checked'),
                          (input) => input.value as Value,
                        ),
                      );
                  },
                })}
                type="checkbox"
                data-fui="checkbox"
                name={name}
                form={form}
                value={option.value}
                disabled={option.disabled}
                checked={value ? value.includes(option.value) : undefined}
                defaultChecked={value ? undefined : defaultValue.includes(option.value)}
              />
              {option.label}
            </label>
          ))}
        </div>
      </details>
      {/* After the list, which stays where it is while options are chosen. */}
      <div {...parts?.pills} data-part="pills" />
    </fieldset>
  );
}

export type TagsInputProps = Omit<
  InputFieldProps,
  'value' | 'defaultValue' | 'type' | 'minLength' | 'maxLength' | 'pattern'
> &
  Omit<FieldLooks, 'fullWidth'> & {
    /** What a value is. `email` and `url` also check each of them. */
    type?: 'text' | 'email' | 'url' | undefined;
    value?: readonly string[] | undefined;
    defaultValue?: readonly string[] | undefined;
    onValueChange?: ((values: string[]) => void) | undefined;
    /** What can be chosen. Those that are chosen already are left out, and give their pill its label. */
    suggestions?: readonly AutocompleteSuggestion[] | undefined;
    /** Called for a value that is not a suggestion. Return `false` to keep it out. */
    onCreate?: ((value: string) => boolean | void) | undefined;
    /** Take nothing but the suggestions. */
    knownOnly?: boolean | undefined;
    /** `Harbor` and `harbor` are the same value, and so are `Açores` and `acores`. */
    ignoreCase?: boolean | undefined;
    /** How many values there can be. A count shows under the field. */
    limit?: number | undefined;
    /** The rules for each value. */
    minLength?: number | undefined;
    maxLength?: number | undefined;
    pattern?: string | undefined;
    /** Submit one entry with commas, instead of one for each value. */
    joined?: boolean | undefined;
    /** A button that takes all of them away. */
    clearable?: boolean | undefined;
    minQueryLength?: number | undefined;
    /** `false` when the server filters: listen to `onSearchChange` and pass new suggestions. */
    filter?: boolean | undefined;
    onSearchChange?: ((query: string) => void) | undefined;
    /** Show that suggestions are on their way. */
    loading?: boolean | undefined;
    /** Shown when no suggestion matches. */
    emptyLabel?: string | undefined;
    parts?: Parts<{ root: 'div'; label: 'label'; input: 'input'; pills: 'div' }> | undefined;
  };

export function TagsInput({
  label,
  id,
  type = 'text',
  value,
  defaultValue,
  onChange,
  onValueChange,
  suggestions,
  onCreate,
  knownOnly,
  ignoreCase,
  limit,
  minLength,
  maxLength,
  pattern,
  joined,
  clearable,
  minQueryLength,
  filter = true,
  onSearchChange,
  loading,
  emptyLabel,
  onFocus,
  onBlur,
  className,
  style,
  parts,
  ...props
}: TagsInputProps) {
  const [looks, input] = takeLooks(props);
  const generated = useId();
  const control = id ?? generated;
  const list = suggestions && control + '-suggestions';
  const [, recheck] = useReducer((count: number) => count + 1, 0);
  const root = useBehavior<HTMLDivElement>(tagsInputBehaviors, {
    structure: list,
    refresh: true,
  });
  const options = useSuggestions(suggestions);
  useEvents(root, {
    'fui:create': (event) => {
      if (onCreate?.(event.detail.value) === false) event.preventDefault();
    },
    'fui:search': (event) => onSearchChange?.(event.detail.query),
  });
  // The pills of the first paint. From then on the behavior draws them, and React leaves them alone.
  const [first] = useState(() =>
    (value ?? defaultValue ?? []).map((one) => {
      const known = suggestions?.find((item) => typeof item === 'object' && item.value === one);
      return (
        <span key={one} data-part="pill" data-value={one}>
          <bdi data-part="pill-text">{typeof known === 'object' ? known.label : one}</bdi>
        </span>
      );
    }),
  );
  /** The focus goes from the field to its pills and back, and all of it is this field. */
  const across = (handler: typeof onFocus) =>
    handler &&
    ((event: FocusEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget))
        handler(event as unknown as FocusEvent<HTMLInputElement>);
    });
  return (
    <div
      {...join(parts?.root, { onFocus: across(onFocus), onBlur: across(onBlur) })}
      className={className}
      style={style}
      {...looks}
      {...styleOptions({
        type: type === 'url' ? type : undefined,
        'known-only': knownOnly,
        'ignore-case': ignoreCase,
        limit,
        'min-length': minLength,
        'max-length': maxLength,
        pattern,
        joined,
        clearable,
        'min-query': minQueryLength,
        filter: filter ? undefined : 'none',
        loading,
        'empty-label': emptyLabel,
      })}
      data-fui="tags-input"
      ref={root}
    >
      {label != null && (
        <label {...parts?.label} htmlFor={control}>
          {label}
        </label>
      )}
      <input
        {...join(parts?.input, {
          ...input,
          value: value && joinTags(value),
          defaultValue: value ? undefined : defaultValue && joinTags(defaultValue),
          onChange(event: ChangeEvent<HTMLInputElement>) {
            onChange?.(event);
            onValueChange?.(splitTags(event.currentTarget.value));
            // The pills go back to these values, unless the page has others by then.
            if (value) recheck();
          },
        })}
        type={type === 'email' ? type : undefined}
        multiple={type === 'email' || undefined}
        data-fui="input"
        id={control}
        list={list}
      />
      <div {...parts?.pills} data-part="pills">
        {first}
      </div>
      {list && <datalist id={list}>{options}</datalist>}
    </div>
  );
}

export type SignatureProps = Omit<InputFieldProps, 'value' | 'defaultValue' | 'type'> & {
  /** A typed name, or a drawing as the text of an SVG. Empty until there is one. */
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  /** What it starts with. Everybody can change to the other way. */
  defaultMode?: 'draw' | 'type' | undefined;
  /** It is done: nothing can be changed, and the ink goes to the start of the line. */
  signed?: boolean | undefined;
  /** Shows Undo in a field that is `signed`. Set `signed` to `false` here. */
  onReopen?: (() => void) | undefined;
  /** Under the line, such as the name and the date. */
  details?: ReactNode;
  /** In the row of the buttons, at its end. */
  actions?: ReactNode;
  parts?:
    | Parts<{ root: 'div'; label: 'label'; input: 'input'; details: 'div'; actions: 'div' }>
    | undefined;
};

/** A line to sign on, with a finger, a pen or the mouse, or by typing a name. */
export function Signature({
  label,
  id,
  onChange,
  onValueChange,
  defaultMode,
  signed,
  onReopen,
  details,
  actions,
  className,
  style,
  parts,
  ...props
}: SignatureProps) {
  const generated = useId();
  const control = id ?? generated;
  const root = useBehavior<HTMLDivElement>(signatureBehaviors, {
    structure: actions != null,
    refresh: true,
  });
  useEvents(root, {
    'fui:signature-reopen': (event) => {
      // The attribute belongs to React.
      event.preventDefault();
      onReopen?.();
    },
  });
  return (
    <div
      {...parts?.root}
      className={className}
      style={style}
      {...styleOptions({
        mode: defaultMode === 'type' ? defaultMode : undefined,
        signed: signed && onReopen ? 'undoable' : signed,
      })}
      data-fui="signature"
      ref={root}
    >
      {label != null && (
        <label {...parts?.label} htmlFor={control}>
          {label}
        </label>
      )}
      <input
        {...join(parts?.input, {
          ...props,
          onChange(event: ChangeEvent<HTMLInputElement>) {
            onChange?.(event);
            onValueChange?.(event.currentTarget.value);
          },
        })}
        id={control}
      />
      {details != null && (
        <div {...parts?.details} data-part="details">
          {details}
        </div>
      )}
      {actions != null && (
        <div {...parts?.actions} data-part="actions">
          {actions}
        </div>
      )}
    </div>
  );
}

/** A file that the server has already. */
export type UploadedFile = {
  value: string;
  name: string;
  /** An image, or the poster of a video. */
  src?: string | undefined;
  kind?: 'image' | 'video' | undefined;
  /** Length of a video, in seconds. */
  duration?: number | undefined;
  /** Such as its size. */
  detail?: ReactNode;
  /** Buttons of its own, before the one that removes it. */
  actions?: ReactNode;
};
/** What one upload gets to say how it is going, and to hear that it was called off. */
export type UploadProgress = {
  /** From 0 to 1. */
  progress: (value: number) => void;
  signal: AbortSignal;
};
export type FileUploadProps = Omit<InputFieldProps, 'value' | 'defaultValue'> & {
  hint?: ReactNode;
  dropLabel?: ReactNode;
  layout?: 'dropzone' | 'inline' | 'grid' | undefined;
  /** In a grid: the whole picture, or as much of it as fills the tile. */
  fit?: 'contain' | 'cover' | undefined;
  size?: ComponentSize | undefined;
  previewImages?: boolean | undefined;
  /** Show a still of each local video. Already on in a grid. */
  previewVideos?: boolean | undefined;
  /** The most bytes that one file can have. */
  maxSize?: number | undefined;
  /** The most files, counting those of `items`. */
  maxFiles?: number | undefined;
  /** The files that the server has already, before the ones that are added. */
  items?: readonly UploadedFile[] | undefined;
  onItemRemove?: ((value: string) => void) | undefined;
  /**
   * Send a file as soon as it is added. Return what the server calls it from then on. A rejection
   * shows its message with a button to try again.
   */
  onUpload?: ((file: File, upload: UploadProgress) => Promise<string | void>) | undefined;
  /** Or let the component send each file there, as a form would. The answer is its name. */
  uploadUrl?: string | undefined;
  /**
   * Send the files to `uploadUrl` in parts, with the tus protocol. They go on after a lost
   * connection, a pause or a reload, and a form that is sent too early waits for them.
   */
  resumable?: boolean | undefined;
  /** The most bytes in one request, 5 MB if you do not say. */
  partSize?: number | undefined;
  /** How many files go at the same time, 3 if you do not say. */
  parallel?: number | undefined;
  /** Headers for the requests to `uploadUrl`, such as a CSRF token. A function is asked each time. */
  uploadHeaders?: HeadersInit | ((file: File) => HeadersInit) | undefined;
  /** Send the cookies along when `uploadUrl` is on another origin. */
  withCredentials?: boolean | undefined;
  /** The server has a file now, and this is what it calls it. */
  onUploaded?: ((value: string, file: File) => void) | undefined;
  /**
   * Change each file before it is sent or added to the form. Return the new one, or nothing to leave
   * it as it is. An `Error` refuses the file, and its message says why.
   */
  transform?:
    | ((file: File, options: { signal: AbortSignal }) => File | void | Promise<File | void>)
    | undefined;
  /**
   * The form field of the files. Those that the server has already are sent by their names, as
   * `uploaded-` and this name, or as `orderName` if you set that.
   */
  name?: string | undefined;
  /** Change the order by dragging, or with the arrow keys on the handle of a file. */
  sortable?: boolean | undefined;
  /** The names of uploaded files, and the files themselves that are still in the form. */
  onSort?: ((order: (string | File)[]) => void) | undefined;
  /** Send the order with the form under this name, with one value for each file. */
  orderName?: string | undefined;
  /** A mark on the first file, such as "Cover". */
  firstLabel?: string | undefined;
  /** With firstLabel and multiple, let people move a file to the front in one step. */
  makeFirstLabel?: string | undefined;
  parts?:
    | Parts<{
        root: 'div';
        label: 'label';
        dropzone: 'div';
        'upload-icon': 'span';
        input: 'input';
        files: 'ul';
        status: 'div';
      }>
    | undefined;
};

export function FileUpload({
  label,
  id,
  hint,
  dropLabel,
  layout,
  fit,
  size,
  previewImages,
  previewVideos,
  maxSize,
  maxFiles,
  items,
  onItemRemove,
  onUpload,
  uploadUrl,
  resumable,
  partSize,
  parallel,
  uploadHeaders,
  withCredentials,
  onUploaded,
  transform,
  sortable,
  onSort,
  orderName,
  firstLabel,
  makeFirstLabel,
  className,
  style,
  parts,
  'aria-describedby': describedBy,
  ...props
}: FileUploadProps) {
  const say = useWords('file-upload');
  const root = useBehavior<HTMLDivElement>(fileUploadBehaviors);
  // An attribute goes before the words of the language, as on the rows that the behavior draws.
  const removal =
    parts?.root?.['data-remove-label'] ??
    (props as Record<string, unknown>)['data-remove-label'] ??
    '';
  const removeName = (name: string) => {
    const own = String(removal);
    if (!own) return say('removeLabel', { name });
    return own.includes('{name}') ? own.replaceAll('{name}', () => name) : own + ' ' + name;
  };
  useEvents(root, {
    'fui:transform': (event) => {
      const { file, signal, respondWith } = event.detail;
      // A function, so that only a few files are open at the same time.
      if (transform) respondWith(() => transform(file, { signal }));
    },
    'fui:upload-request': (event) => {
      const { file, headers } = event.detail;
      const own = typeof uploadHeaders === 'function' ? uploadHeaders(file) : uploadHeaders;
      new Headers(own).forEach((value, name) => headers.set(name, value));
    },
    'fui:uploaded': (event) => onUploaded?.(event.detail.value, event.detail.file),
    'fui:upload': (event) => {
      if (!onUpload) return;
      event.preventDefault();
      const { file, progress, signal, done, fail } = event.detail;
      // In a promise from the start, so that an error before the first `await` fails the file too.
      new Promise<string | void>((settle) => settle(onUpload(file, { progress, signal }))).then(
        done,
        (error) => fail(error?.message),
      );
    },
    'fui:sort': (event) => onSort?.(event.detail.order),
    'fui:file-remove': (event) => {
      const { value } = event.detail;
      // One that was sent from here goes by itself, unless the page draws it by now.
      if (items?.some((item) => item.value === value)) event.preventDefault();
      onItemRemove?.(value);
    },
  });
  // When the page draws an uploaded file, retire its temporary row before a parent reads the list.
  useLayoutEffect(() => {
    root.current?.dispatchEvent(new Event('fui:refresh'));
  });
  const generated = useId();
  const control = id ?? generated;
  const hintId = hint ? control + '-hint' : undefined;
  return (
    <div
      {...parts?.root}
      className={className}
      style={style}
      data-fui="file-upload"
      ref={root}
      {...styleOptions({
        layout,
        fit,
        size,
        'preview-images': previewImages,
        'preview-videos': previewVideos,
        'max-size': maxSize,
        'max-files': maxFiles,
        'upload-url': uploadUrl,
        resumable,
        'part-size': partSize,
        parallel,
        'with-credentials': withCredentials,
        sortable,
        'order-name': orderName,
        'first-label': firstLabel,
        'make-first-label': makeFirstLabel,
      })}
    >
      {label != null && (
        <label {...parts?.label} htmlFor={control}>
          {label}
        </label>
      )}
      <div {...parts?.dropzone} data-part="dropzone">
        <span {...parts?.['upload-icon']} data-part="upload-icon" aria-hidden="true">
          <span data-fui="icon" data-icon="upload" />
        </span>
        <strong>{dropLabel ?? say('dropLabel')}</strong>
        {hint && <small id={hintId}>{hint}</small>}
        <input
          {...join(parts?.input, props)}
          id={control}
          type="file"
          aria-describedby={[describedBy, hintId].filter(Boolean).join(' ') || undefined}
        />
      </div>
      <ul role="list" {...parts?.files} data-part="files">
        {items?.map(({ value, name, src, kind, duration, detail, actions }) => (
          <li key={value} data-part="file" data-value={value} data-kind={kind}>
            {src ? (
              <img src={src} alt="" />
            ) : (
              <span data-fui="icon" data-icon={kind === 'video' ? 'video' : 'file'} />
            )}
            {kind === 'video' && src && (
              <span
                data-part="duration"
                role="img"
                aria-label={
                  duration == null
                    ? say('videoLabel')
                    : say('videoLabel') + ', ' + mediaTime(duration)
                }
              >
                <span data-fui="icon" data-icon="play" aria-hidden="true" />
                {duration != null && <span>{mediaTime(duration)}</span>}
              </span>
            )}
            <span data-part="name">
              <span>{name}</span>
            </span>
            {detail && <small>{detail}</small>}
            {actions && <div data-part="actions">{actions}</div>}
            {onItemRemove && (
              <button
                type="button"
                data-part="remove"
                aria-label={removeName(name)}
                disabled={props.disabled}
              >
                <span data-fui="icon" data-icon="x" aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <div {...parts?.status} data-part="status" role="status" />
    </div>
  );
}
export { SelectMenu, type SelectMenuProps, type SelectMenuOption } from './select-menu.js';
export {
  Wheel,
  WheelColumn,
  type WheelColumnProps,
  type WheelProps,
} from './advanced-forms/wheel.js';
