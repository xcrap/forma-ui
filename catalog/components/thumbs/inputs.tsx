import type { ReactNode } from 'react';
import {
  Button,
  ButtonGroup,
  Dropdown,
  Icon,
  NumberInput,
  PasswordInput,
  Rating,
  Segmented,
} from '@forma-ui/react';

export const inputsThumbs = {
  segmented: (
    <Segmented
      legend="Show"
      hideLegend
      name="thumb-segmented"
      defaultValue="drafts"
      options={['All', 'Drafts', 'Live'].map((label) => ({
        value: label.toLowerCase(),
        label,
      }))}
    />
  ),
  'number-input': (
    <NumberInput aria-label="Copies" defaultValue={24} style={{ width: '9rem' }} layout="split" />
  ),
  'password-input': (
    <PasswordInput
      aria-label="Password"
      autoComplete="off"
      defaultValue="paper-boat"
      style={{ width: '14rem' }}
    />
  ),
  rating: (
    <Rating
      legend="Rating"
      hideLegend
      name="thumb-rating"
      size="lg"
      defaultValue={4}
      clearLabel={false}
    />
  ),
  'button-group': (
    <ButtonGroup label="Publish">
      <Button>Publish</Button>
      <Dropdown
        label={<Icon name="chevron-down" />}
        triggerProps={{ iconOnly: true, 'aria-label': 'More' }}
      >
        {null}
      </Dropdown>
    </ButtonGroup>
  ),
} satisfies Record<string, ReactNode>;
