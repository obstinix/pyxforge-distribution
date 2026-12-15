// PyxForge's four house themes, as the app defines them (internal/ui/theme in the PyxForge
// repository: smoked_kraft.go, ink_paper.go, verdigris_forge.go, monochrome.go, crimson.go). The
// site's own palette ("Forge", the stylesheet's defaults) is where a visit starts; the screen-break
// (src/scripts/fracture.ts) moves it to the next of these, in the app's menu order, and back.

export interface SiteTheme {
  id: string;
  name: string;
  note: string;
  light: boolean;
  /** CSS custom properties the site's tokens are built from. */
  vars: Record<string, string>;
}

// surfaces: sunken, base (the page), raised, overlay; text: primary, secondary, tertiary;
// status: success, warning, error; syntax: the editor's colours for each token kind.
const theme = (
  id: string,
  name: string,
  note: string,
  light: boolean,
  c: {
    sunken: string;
    base: string;
    raised: string;
    strong: string;
    text: [string, string, string];
    success: string;
    warning: string;
    error: string;
    syn: { comment: string; keyword: string; type: string; fn: string; variable: string; constant: string; string: string; number: string; operator: string; attribute: string };
  },
): SiteTheme => ({
  id,
  name,
  note,
  light,
  vars: {
    '--ink-0': c.sunken,
    '--ink-1': c.sunken,
    '--ink-2': c.base,
    '--ink-3': c.raised,
    '--ink-4': c.strong,
    '--chalk': c.text[0],
    '--graphite': c.text[1],
    '--outline': c.text[2],
    '--sage': c.success,
    '--amber': c.warning,
    '--danger': c.error,
    '--syn-comment': c.syn.comment,
    '--syn-keyword': c.syn.keyword,
    '--syn-type': c.syn.type,
    '--syn-function': c.syn.fn,
    '--syn-variable': c.syn.variable,
    '--syn-constant': c.syn.constant,
    '--syn-string': c.syn.string,
    '--syn-number': c.syn.number,
    '--syn-operator': c.syn.operator,
    '--syn-attribute': c.syn.attribute,
  },
});

export const THEMES: SiteTheme[] = [
  theme('smoked-kraft', 'Smoked Kraft', 'The default: warm kraft dark, chalk text, lichen sage strings.', false, {
    sunken: '#14120f',
    base: '#1c1916',
    raised: '#26211b',
    strong: '#302a23',
    text: ['#e8e6e1', '#b5b0a8', '#969088'],
    success: '#8a9a7b',
    warning: '#d19a66',
    error: '#d4685a',
    syn: { comment: '#969088', keyword: '#e8e6e1', type: '#cbc6bd', fn: '#e4e2dd', variable: '#ccc5bd', constant: '#ffdcbf', string: '#8a9a7b', number: '#f6bb84', operator: '#b5b0a8', attribute: '#c0bbb3' },
  }),
  theme('ink-paper', 'Ink & Paper', 'Light: black ink on warm paper, sepia literals.', true, {
    sunken: '#f3f3f4',
    base: '#faf9f6',
    raised: '#ffffff',
    strong: '#e4e1dc',
    text: ['#1a1c1c', '#4c4546', '#6e6566'],
    success: '#2f6b3a',
    warning: '#8a5300',
    error: '#ba1a1a',
    syn: { comment: '#6e6566', keyword: '#000000', type: '#474747', fn: '#1b1b1b', variable: '#4c4546', constant: '#6b4e2e', string: '#6b4e2e', number: '#6b4e2e', operator: '#4c4546', attribute: '#474747' },
  }),
  theme('verdigris-forge', 'Verdigris Forge', 'Patina green, cream text, copper-amber operators.', false, {
    sunken: '#091612',
    base: '#111e1a',
    raised: '#1f2d28',
    strong: '#2d5a4c',
    text: ['#f4ede2', '#c2c8c4', '#8c928f'],
    success: '#72b896',
    warning: '#d48243',
    error: '#ffb4ab',
    syn: { comment: '#8c928f', keyword: '#a1d1bf', type: '#b5ccc2', fn: '#bcedda', variable: '#c2c8c4', constant: '#f4ede2', string: '#90bfae', number: '#ccc6bb', operator: '#d48243', attribute: '#d0e8de' },
  }),
  theme('monochrome', 'Monochrome', 'Near-black and a grey ramp; colour only where it means something.', false, {
    sunken: '#000000',
    base: '#0c0c0c',
    raised: '#151515',
    strong: '#262626',
    text: ['#ededed', '#a0a0a0', '#8c8c8c'],
    success: '#10b981',
    warning: '#f59e0b',
    error: '#ef4444',
    syn: { comment: '#8c8c8c', keyword: '#ffffff', type: '#d4d4d4', fn: '#ededed', variable: '#c8c8c8', constant: '#bdbdbd', string: '#b0b0b0', number: '#bdbdbd', operator: '#a0a0a0', attribute: '#c8c8c8' },
  }),
];

export interface Accent {
  dark: { fill: string; hover: string; on: string; text: string };
  light: { fill: string; hover: string; on: string; text: string };
}

/** The app's hand-made Crimson accent (crimson.go), its default, for dark and light themes. */
export const CRIMSON: Accent = {
  dark: { fill: '#e0566a', hover: '#e86f80', on: '#1a0a0d', text: '#e86f80' },
  light: { fill: '#b0243a', hover: '#c02f46', on: '#ffffff', text: '#b0243a' },
};

/** The custom properties for an accent on a theme. */
export const accentVars = (a: Accent, light: boolean): Record<string, string> => {
  const s = light ? a.light : a.dark;
  return { '--crimson': s.fill, '--crimson-fill': s.fill, '--crimson-fill-hi': s.hover, '--on-accent': s.on, '--crimson-text': s.text };
};

/** The cycle the screen-break follows: the site's own palette, then the house themes. */
export const CYCLE = ['forge', ...THEMES.map((t) => t.id)];
export const themeName = (id: string) => (id === 'forge' ? 'Forge (this site)' : (THEMES.find((t) => t.id === id)?.name ?? id));
