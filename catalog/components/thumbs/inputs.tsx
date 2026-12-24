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

/* A form of its own keeps the choices apart when the same specimen is on the page twice. */
export const inputsThumbs = {
  segmented: (
    <form>
      <Segmented
        legend="Show"
        hideLegend
        name="specimen-segmented"
        defaultValue="drafts"
        options={['All', 'Drafts', 'Live'].map((label) => ({
          value: label.toLowerCase(),
          label,
        }))}
      />
    </form>
  ),
  'number-input': <NumberInput aria-label="Copies" defaultValue={24} layout="split" />,
  'password-input': (
    <PasswordInput aria-label="Password" autoComplete="off" defaultValue="paper-boat" />
  ),
  rating: (
    <form>
      <Rating
        legend="Rating"
        hideLegend
        name="specimen-rating"
        size="lg"
        defaultValue={4}
        clearLabel={false}
      />
    </form>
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
