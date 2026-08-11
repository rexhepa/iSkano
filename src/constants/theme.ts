export const themes = {
  light: {
    bg: '#F7F6F2',
    card: '#FFFFFF',
    ink: '#1C1B18',
    secondary: '#6E6C64',
    hairline: '#EEECE5',
    accent: '#1D9E75',
    accentText: '#0E6B52',
    chipBg: '#E6F4ED',
    chipText: '#0E6B52',
    delete: '#BE4437',
    beam: '#A9F0D4',
    userBubble: '#0E6B52',
    userBubbleText: '#FFFFFF',
    toggleOff: '#D8D6CE',
  },
  dark: {
    bg: '#161614',
    card: '#201F1B',
    ink: '#F1EFE9',
    secondary: '#A5A399',
    hairline: '#2C2B26',
    accent: '#2FBF8F',
    accentText: '#7BE0BC',
    chipBg: '#16342A',
    chipText: '#7BE0BC',
    delete: '#E5766B',
    beam: '#A9F0D4',
    userBubble: '#2FBF8F',
    userBubbleText: '#08281C',
    toggleOff: '#3A3933',
  },
};

export type Theme = typeof themes.light;

export const fabGradient = ['#24B98A', '#0E6B52'] as const;

export const fonts = {
  display: 'BricolageGrotesque_700Bold',
  displaySemi: 'BricolageGrotesque_600SemiBold',
  mono: 'JetBrainsMono_500Medium',
};

export const mono = 'JetBrainsMono_500Medium';
