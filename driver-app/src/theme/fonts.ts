import type { FontSource } from 'expo-font';

export const fontAssets: Record<string, FontSource> = {
  'RCSAllo-Light': require('../../assets/fonts/RCSAllo-Light.ttf'),
  'RCSAllo-LightItalic': require('../../assets/fonts/RCSAllo-LightItalic.ttf'),
  'RCSAllo-Regular': require('../../assets/fonts/RCSAllo-Regular.ttf'),
  'RCSAllo-RegularItalic': require('../../assets/fonts/RCSAllo-RegularItalic.ttf'),
  'RCSAllo-SemiBold': require('../../assets/fonts/RCSAllo-SemiBold.ttf'),
  'RCSAllo-SemiBoldItalic': require('../../assets/fonts/RCSAllo-SemiBoldItalic.ttf'),
  'RCSAllo-Bold': require('../../assets/fonts/RCSAllo-Bold.ttf'),
  'RCSAllo-BoldItalic': require('../../assets/fonts/RCSAllo-BoldItalic.ttf'),
  'RCSAllo-Black': require('../../assets/fonts/RCSAllo-Black.ttf'),
  'RCSAllo-BlackItalic': require('../../assets/fonts/RCSAllo-BlackItalic.ttf'),
  'NotoSansDevanagari-Regular': require('../../assets/fonts/NotoSansDevanagari-Regular.ttf'),
  'NotoSansDevanagari-SemiBold': require('../../assets/fonts/NotoSansDevanagari-SemiBold.ttf'),
  'NotoSansDevanagari-Bold': require('../../assets/fonts/NotoSansDevanagari-Bold.ttf'),
};

export const fonts = {
  light: 'RCSAllo-Light',
  lightItalic: 'RCSAllo-LightItalic',
  normal: 'RCSAllo-Regular',
  italic: 'RCSAllo-RegularItalic',
  semibold: 'RCSAllo-SemiBold',
  semiboldItalic: 'RCSAllo-SemiBoldItalic',
  bold: 'RCSAllo-Bold',
  boldItalic: 'RCSAllo-BoldItalic',
  black: 'RCSAllo-Black',
  blackItalic: 'RCSAllo-BlackItalic',
} as const;

export const devanagariFonts = {
  normal: 'NotoSansDevanagari-Regular',
  semibold: 'NotoSansDevanagari-SemiBold',
  bold: 'NotoSansDevanagari-Bold',
} as const;
