import {
  Button,
  ButtonGroup,
  Dropdown,
  Field,
  Icon,
  NumberInput,
  PasswordInput,
  Rating,
  RatingValue,
  Segmented,
  type ButtonVariant,
} from 'formafui/react';
import { choice, defineLab, unless, type Lab } from './model';

const scale = choice('Size', ['Small', 'Medium', 'Large'], 'Medium');
const sizes = (value: string) => (value === 'Small' ? 'sm' : value === 'Large' ? 'lg' : undefined);

const fieldLook = choice('Appearance', ['Outline', 'Soft', 'Underline', 'Ghost']);
type FieldLook = 'soft' | 'underline' | 'ghost';

export const inputsLabs = {
  segmented: defineLab(
    [
      choice('Content', ['Text', 'Icon and text', 'Icon only', 'Text and count']),
      choice('Appearance', ['Soft', 'Solid', 'Outline', 'Ghost']),
      scale,
      choice('Width', ['Hug', 'Full']),
      choice('State', ['Enabled', 'One disabled', 'Disabled']),
    ],
    ([content, look, size, width, state]) => (
      <Segmented
        legend="Proof view"
        name="proof-view-lab"
        defaultValue="spread"
        appearance={unless('Soft', look)}
        size={sizes(size)}
        iconOnly={content === 'Icon only'}
        fullWidth={width === 'Full'}
        disabled={state === 'Disabled'}
        options={(['page', 'spread', 'grid'] as const).map((value) => ({
          value,
          label: { page: 'Page', spread: 'Spread', grid: 'Grid' }[value],
          icon: content.startsWith('Icon') ? (
            <Icon name={({ page: 'file', spread: 'columns-2', grid: 'grid' } as const)[value]} />
          ) : undefined,
          count:
            content === 'Text and count' ? { page: 48, spread: 24, grid: 6 }[value] : undefined,
          disabled: (state === 'One disabled' && value === 'grid') || undefined,
        }))}
      />
    ),
  ),
  'number-input': defineLab(
    [
      choice('Layout', ['Buttons at the end', 'Split']),
      scale,
      fieldLook,
      choice('Unit', ['None', 'Prefix', 'Suffix']),
      choice('State', ['Enabled', 'At the limit', 'Invalid', 'Read only', 'Disabled']),
    ],
    ([layout, size, look, unit, state]) => (
      <Field>
        <label htmlFor="print-run">Print run</label>
        <NumberInput
          id="print-run"
          name="run"
          min={0}
          max={500}
          step={10}
          defaultValue={state === 'At the limit' ? 500 : 240}
          layout={layout === 'Split' ? 'split' : undefined}
          size={sizes(size)}
          appearance={unless<FieldLook>('Outline', look)}
          prefix={unit === 'Prefix' ? '×' : undefined}
          suffix={unit === 'Suffix' ? 'copies' : undefined}
          aria-invalid={state === 'Invalid' || undefined}
          readOnly={state === 'Read only'}
          disabled={state === 'Disabled'}
        />
      </Field>
    ),
  ),
  'password-input': defineLab(
    [
      choice('Requirements', ['Visible', 'Hidden']),
      scale,
      fieldLook,
      choice('State', ['Enabled', 'Invalid', 'Read only', 'Disabled']),
    ],
    ([requirements, size, look, state]) => (
      <Field>
        <label htmlFor="desk-password">Desk password</label>
        <PasswordInput
          id="desk-password"
          name="password"
          autoComplete="off"
          defaultValue="paper-boat"
          size={sizes(size)}
          appearance={unless<FieldLook>('Outline', look)}
          capsLockLabel="Caps lock is on"
          requirements={
            requirements === 'Visible'
              ? [
                  { label: 'At least 12 characters', pattern: '.{12,}' },
                  { label: 'A number', pattern: '[0-9]' },
                  { label: 'A symbol', pattern: '[^A-Za-z0-9]' },
                ]
              : undefined
          }
          aria-invalid={state === 'Invalid' || undefined}
          readOnly={state === 'Read only'}
          disabled={state === 'Disabled'}
        />
      </Field>
    ),
  ),
  rating: defineLab(
    [
      choice('Type', ['Interactive', 'Read only']),
      choice('Score', ['None', '3', '5'], '3'),
      scale,
      choice('Stars', ['5', '3', '10']),
      choice('Clear', ['Offered', 'Left out'], 'Offered', ['Type', 'Read only']),
    ],
    ([type, score, size, stars, clear]) => {
      const value = Math.min(score === 'None' ? 0 : Number(score), Number(stars));
      return type === 'Read only' ? (
        <RatingValue value={value} max={Number(stars)} size={sizes(size)} />
      ) : (
        <Rating
          legend="Cover photograph"
          name="cover-rating-lab"
          defaultValue={value || undefined}
          size={sizes(size)}
          max={Number(stars)}
          clearLabel={clear === 'Offered' ? undefined : false}
        />
      );
    },
  ),
  'button-group': defineLab(
    [
      choice('Kind', ['Actions', 'Split button']),
      choice('Appearance', ['Primary', 'Secondary', 'Danger'], 'Secondary'),
      scale,
      choice('Orientation', ['Horizontal', 'Vertical']),
      choice('Width', ['Hug', 'Full']),
    ],
    ([kind, appearance, size, orientation, width]) => {
      const shared = { variant: unless<ButtonVariant>('Primary', appearance) } as const;
      const group = {
        size: sizes(size),
        orientation: unless<'vertical'>('Horizontal', orientation),
        fullWidth: width === 'Full',
      } as const;
      return kind === 'Split button' ? (
        <ButtonGroup label="Publish story" {...group}>
          <Button {...shared}>Publish</Button>
          <Dropdown
            label={<Icon name="chevron-down" />}
            triggerProps={{ ...shared, iconOnly: true, 'aria-label': 'More ways to publish' }}
          >
            <button type="button">Schedule…</button>
            <button type="button">Publish without a notice</button>
          </Dropdown>
        </ButtonGroup>
      ) : (
        <ButtonGroup label="Photograph actions" {...group}>
          <Button {...shared}>Edit</Button>
          <Button {...shared}>Copy</Button>
          <Button {...shared}>Share</Button>
        </ButtonGroup>
      );
    },
  ),
} satisfies Record<string, Lab>;
