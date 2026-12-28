/*
  The sections of the guides, by the page and then by the name they have in an address. The pages
  take their headings from here and the search finds them by it, without loading a guide.
*/
export const guideSections = {
  installation: {
    tailwind: 'Install with Tailwind',
    html: 'Install with HTML',
    react: 'Install with React',
    agents: 'Working with coding agents',
    page: 'The rest of the page',
    reset: 'If your site has a CSS reset',
    browsers: 'Browsers and frameworks',
    files: 'Files on another host',
    policy: 'Content-Security-Policy',
  },
  theming: {
    looks: 'Choose a look',
    font: 'Waka Sans and other fonts',
    accent: 'Use your color',
    modes: 'Light and dark',
    density: 'Density',
    values: 'Change single values',
    'own-css': 'In your own CSS',
  },
  control: {
    options: 'Tone and appearance',
    sizes: 'Sizes',
    width: 'Width',
    variables: 'Style variables',
    parts: 'One part of it',
    markup: 'Your own markup',
    words: 'Your own words',
  },
  stack: {
    stack: 'Stack',
    cluster: 'Cluster',
    reference: 'Reference',
  },
  validation: {
    rules: 'Rules and messages',
    server: 'An answer from your server',
    'without-script': 'What the server receives',
    leaving: 'Changes that are not saved',
  },
  'server-html': {
    swap: 'Markup that arrives later',
    state: 'State in the markup',
    saved: '“Saved” after a redirect',
    sorting: 'Sort on the server',
    versions: 'Two people, one record',
    scope: 'One part of a page',
    events: 'Follow what happens',
  },
  uploads: {
    sending: 'Files that go right away',
    gallery: 'From the upload to a gallery',
    protocol: 'What goes over the network',
    php: 'A server in PHP',
    node: 'A server in Node',
    change: 'Change a file first',
    more: 'Tokens, cookies and other servers',
  },
  accessibility: {
    'built-in': 'What you get',
    yours: 'What you write',
    checks: 'How it is checked',
  },
} as const satisfies Record<string, Record<string, string>>;

export type GuideWithSections = keyof typeof guideSections;
