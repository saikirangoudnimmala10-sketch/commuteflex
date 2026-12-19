import type { ThemeId } from '../types/commute';

export interface ThemeSpec {
  id: ThemeId;
  name: string;
  tagline: string;
  unlockRequirement: string;
  isDark: boolean;
  premiumOnly?: boolean;
  vars: {
    '--cf-bg': string;
    '--cf-surface': string;
    '--cf-surface-muted': string;
    '--cf-border': string;
    '--cf-text': string;
    '--cf-text-muted': string;
    '--cf-accent': string;
    '--cf-accent-hover': string;
    '--cf-accent-soft': string;
    '--cf-accent-fg': string;
    '--cf-secondary': string;
  };
  swatches: [string, string, string];
}

export const ANIME_THEMES: ThemeSpec[] = [
  {
    id: 'sakura-dream',
    name: 'Sakura Dream',
    tagline: 'Blossom rose & soft lavender morning light',
    unlockRequirement: 'Included',
    isDark: false,
    vars: {
      '--cf-bg': '#f9f6fb',
      '--cf-surface': '#ffffff',
      '--cf-surface-muted': '#f2ecf7',
      '--cf-border': '#e5dbe9',
      '--cf-text': '#221a2d',
      '--cf-text-muted': '#615570',
      '--cf-accent': '#c93c74',
      '--cf-accent-hover': '#ab2d60',
      '--cf-accent-soft': '#fce8f0',
      '--cf-accent-fg': '#ffffff',
      '--cf-secondary': '#6a52b5',
    },
    swatches: ['#f9f6fb', '#c93c74', '#6a52b5'],
  },
  {
    id: 'sky-adventure',
    name: 'Sky Adventure',
    tagline: 'Open horizon blue with warm morning clouds',
    unlockRequirement: 'Included',
    isDark: false,
    vars: {
      '--cf-bg': '#f3f8fd',
      '--cf-surface': '#ffffff',
      '--cf-surface-muted': '#e7f1fb',
      '--cf-border': '#d3e3f3',
      '--cf-text': '#142436',
      '--cf-text-muted': '#4d6278',
      '--cf-accent': '#1466b8',
      '--cf-accent-hover': '#0f5094',
      '--cf-accent-soft': '#e3effc',
      '--cf-accent-fg': '#ffffff',
      '--cf-secondary': '#d97706',
    },
    swatches: ['#f3f8fd', '#1466b8', '#d97706'],
  },
  {
    id: 'minimal-pastel',
    name: 'Minimal Pastel',
    tagline: 'Calm alabaster paper with clean slate contrast',
    unlockRequirement: 'Included',
    isDark: false,
    vars: {
      '--cf-bg': '#f7f8f7',
      '--cf-surface': '#ffffff',
      '--cf-surface-muted': '#eef0ee',
      '--cf-border': '#dce0dc',
      '--cf-text': '#1e2421',
      '--cf-text-muted': '#58625c',
      '--cf-accent': '#2e6f65',
      '--cf-accent-hover': '#23564e',
      '--cf-accent-soft': '#e4f0ee',
      '--cf-accent-fg': '#ffffff',
      '--cf-secondary': '#6a6592',
    },
    swatches: ['#f7f8f7', '#2e6f65', '#6a6592'],
  },
  {
    id: 'sunset-journey',
    name: 'Sunset Journey',
    tagline: 'Warm apricot horizon with soft coral accents',
    unlockRequirement: 'Silver Rank (500 XP)',
    isDark: false,
    vars: {
      '--cf-bg': '#fcf6f2',
      '--cf-surface': '#ffffff',
      '--cf-surface-muted': '#f7ebe3',
      '--cf-border': '#e9d8cc',
      '--cf-text': '#2c1d18',
      '--cf-text-muted': '#6b5349',
      '--cf-accent': '#cc4f2b',
      '--cf-accent-hover': '#ad3f1f',
      '--cf-accent-soft': '#fdece6',
      '--cf-accent-fg': '#ffffff',
      '--cf-secondary': '#9f3b6a',
    },
    swatches: ['#fcf6f2', '#cc4f2b', '#9f3b6a'],
  },
  {
    id: 'forest-spirit',
    name: 'Forest Spirit',
    tagline: 'Moss canopy green crafted for easy reading',
    unlockRequirement: 'Silver Rank (500 XP)',
    isDark: false,
    vars: {
      '--cf-bg': '#f4f8f4',
      '--cf-surface': '#ffffff',
      '--cf-surface-muted': '#e7f0e7',
      '--cf-border': '#d2e1d2',
      '--cf-text': '#18281b',
      '--cf-text-muted': '#4c624f',
      '--cf-accent': '#26734d',
      '--cf-accent-hover': '#1c593b',
      '--cf-accent-soft': '#e3f3ea',
      '--cf-accent-fg': '#ffffff',
      '--cf-secondary': '#8c6d1f',
    },
    swatches: ['#f4f8f4', '#26734d', '#8c6d1f'],
  },
  {
    id: 'neon-tokyo',
    name: 'Neon Tokyo',
    tagline: 'Deep twilight indigo with crisp electric blue',
    unlockRequirement: 'Gold Rank (1,500 XP)',
    isDark: true,
    vars: {
      '--cf-bg': '#121324',
      '--cf-surface': '#1b1d36',
      '--cf-surface-muted': '#252849',
      '--cf-border': '#323661',
      '--cf-text': '#f1f2fb',
      '--cf-text-muted': '#b2b6d9',
      '--cf-accent': '#569cff',
      '--cf-accent-hover': '#7ab3ff',
      '--cf-accent-soft': '#203259',
      '--cf-accent-fg': '#0b1220',
      '--cf-secondary': '#d870a8',
    },
    swatches: ['#121324', '#569cff', '#d870a8'],
  },
  {
    id: 'cyber-city',
    name: 'Cyber City',
    tagline: 'Cool charcoal transit deck with sharp teal lines',
    unlockRequirement: 'Premium',
    isDark: true,
    premiumOnly: true,
    vars: {
      '--cf-bg': '#0f161b',
      '--cf-surface': '#172229',
      '--cf-surface-muted': '#202f38',
      '--cf-border': '#2e414d',
      '--cf-text': '#eef6f8',
      '--cf-text-muted': '#a3bcc5',
      '--cf-accent': '#2ec4b6',
      '--cf-accent-hover': '#54d4c8',
      '--cf-accent-soft': '#16383b',
      '--cf-accent-fg': '#08181a',
      '--cf-secondary': '#e09f3e',
    },
    swatches: ['#0f161b', '#2ec4b6', '#e09f3e'],
  },
  {
    id: 'midnight-galaxy',
    name: 'Midnight Galaxy',
    tagline: 'Starlight navy night commute mode',
    unlockRequirement: 'Premium',
    isDark: true,
    premiumOnly: true,
    vars: {
      '--cf-bg': '#111121',
      '--cf-surface': '#1a1a32',
      '--cf-surface-muted': '#242442',
      '--cf-border': '#34345c',
      '--cf-text': '#f4f2fc',
      '--cf-text-muted': '#b5b0d6',
      '--cf-accent': '#9c86ff',
      '--cf-accent-hover': '#b4a3ff',
      '--cf-accent-soft': '#2b2452',
      '--cf-accent-fg': '#120f24',
      '--cf-secondary': '#f0a6ca',
    },
    swatches: ['#111121', '#9c86ff', '#f0a6ca'],
  },
];

export function getThemeSpec(id: ThemeId): ThemeSpec {
  return ANIME_THEMES.find((t) => t.id === id) ?? ANIME_THEMES[0];
}
