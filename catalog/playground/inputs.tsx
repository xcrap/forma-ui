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
} from '@forma-ui/react';
import { choice, defineLab, unless, type Lab } from './model';

const scale = choice('Size', ['Small', 'Medium', 'Large'], 'Medium');
const sizes = (value: string) => (value === 'Small' ? 'sm' : value === 'Large' ? 'lg' : undefined);

export const inputsLabs = {
  segmented: defineLab(
    [
      choice('Content', ['Text', 'Icon and text', 'Icon only']),
      scale,
      choice('Width', ['Hug', 'Full']),
      choice('State', ['Enabled', 'One disabled', 'Disabled']),
    ],
    ([content, size, width, state]) => (
      <Segmented
        legend="Proof view"
        name="proof-view-lab"
        defaultValue="spread"
        size={sizes(size)}
        iconOnly={content === 'Icon only'}
        fullWidth={width === 'Full'}
        disabled={state === 'Disabled'}
        options={(['page', 'spread', 'grid'] as const).map((value) => ({
          value,
          label: { page: 'Page', spread: 'Spread', grid: 'Grid' }[value],
          icon:
            content === 'Text' ? undefined : (
              <Icon name={({ page: 'file', spread: 'columns-2', grid: 'grid' } as const)[value]} />
            ),
          disabled: (state === 'One disabled' && value === 'grid') || undefined,
        }))}
      />
    ),
  ),
  'number-input': defineLab(
    [
      choice('Layout', ['Buttons at the end', 'Split']),
      scale,
      choice('Unit', ['None', 'Prefix', 'Suffix']),
      choice('State', ['Enabled', 'At the limit', 'Invalid', 'Read only', 'Disabled']),
    ],
    ([layout, size, unit, state]) => (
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
          controlSize={sizes(size)}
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
      choice('State', ['Enabled', 'Invalid', 'Read only', 'Disabled']),
    ],
    ([requirements, size, state]) => (
      <Field>
        <label htmlFor="desk-password">Desk password</label>
        <PasswordInput
          id="desk-password"
          name="password"
          autoComplete="off"
          defaultValue="paper-boat"
          controlSize={sizes(size)}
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
      choice('Clear', ['Offered', 'Left out']),
    ],
    ([type, score, size, clear]) => {
      const value = score === 'None' ? 0 : Number(score);
      return type === 'Read only' ? (
        <RatingValue value={value} size={sizes(size)} />
      ) : (
        <Rating
          legend="Cover photograph"
          name="cover-rating-lab"
          defaultValue={value || undefined}
          size={sizes(size)}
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
    ],
    ([kind, appearance, size, orientation]) => {
      const shared = {
        variant: unless<ButtonVariant>('Primary', appearance),
        size: sizes(size),
      } as const;
      return kind === 'Split button' ? (
        <ButtonGroup label="Publish story" orientation={unless('Horizontal', orientation)}>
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
        <ButtonGroup label="Photograph actions" orientation={unless('Horizontal', orientation)}>
          <Button {...shared}>Edit</Button>
          <Button {...shared}>Copy</Button>
          <Button {...shared}>Share</Button>
        </ButtonGroup>
      );
    },
  ),
} satisfies Record<string, Lab>;
