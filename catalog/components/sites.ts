/** The finished sites, in the order in which they are shown. */
export interface Site {
  id: string;
  name: string;
  /** One line for the start page. */
  short: string;
  /** What there is to try, for the showcase. */
  text: string;
  /** The paper and ink of the site, so its place looks right before the site itself is there. */
  paper: string;
  ink: string;
}

export const sites = [
  {
    id: 'admin',
    name: 'Tidewheel',
    short: 'Orders, stock and customers of a pottery shop, in one admin.',
    text: 'The admin of a small pottery shop: orders to ship, products to edit and discount codes to set, with real filters, bulk actions and undo.',
    paper: 'light-dark(#f6f6f8, #0f0f12)',
    ink: 'light-dark(#17171c, #f1f1f4)',
  },
  {
    id: 'norte',
    name: 'Norte',
    short: 'Where a team plans its next two weeks, by keyboard.',
    text: 'A planning tool for a small team, with a list, a board, a roadmap and an inbox. Every action has a key.',
    paper: '#0f0f12',
    ink: '#f1f1f4',
  },
  {
    id: 'saldo',
    name: 'Saldo',
    short: 'A bank account that is calm to look at.',
    text: 'A bank account with one large figure that follows your finger along the line. Send money, freeze a card, and see when a goal is full.',
    paper: 'light-dark(#f5f4f1, #11110f)',
    ink: 'light-dark(#1c1b18, #f2f1ec)',
  },
  {
    id: 'turno',
    name: 'Turno',
    short: 'The shifts of a café, set before the first coffee.',
    text: 'A shift planner for cafés, with a working week on the first screen, and its prices, changes and sign-up.',
    paper: 'light-dark(#f1f4f8, #0c1118)',
    ink: 'light-dark(#141b26, #eaf0f8)',
  },
  {
    id: 'promptdeck',
    name: 'Promptdeck',
    short: 'A personal library for text, image and video prompts.',
    text: 'Find a prompt by label, copy the text or open its photo and video references. Add your own prompts and choose a cover. Changes stay in this browser.',
    paper: 'light-dark(#f6f6f8, #0f0f12)',
    ink: 'light-dark(#17171c, #f1f1f4)',
  },
] as const satisfies readonly Site[];

export const siteAddress = ({ id }: Pick<Site, 'id'>) =>
  id === 'promptdeck' ? '/examples/react/promptdeck/' : '/examples/html/' + id + '/';
