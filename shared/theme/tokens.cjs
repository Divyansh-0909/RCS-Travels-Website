/**
 * Single source of truth for the design tokens, shared by the website
 * (Tailwind v4, CSS-first) and the driver app (NativeWind 4 / Tailwind v3,
 * JS-config). Neither Tailwind reads this file directly:
 *
 *   website    -> shared/theme/build-css.cjs generates frontend/src/theme.generated.css
 *   driver app -> driver-app/tailwind.config.js requires this file
 *
 * Rules for anything added here, so both platforms can consume it:
 *   - Colours stay hex/rgb/hsl. React Native cannot parse oklch() or color-mix().
 *   - Sizes stay in px. rem is 16 on the web but 14 in NativeWind (its
 *     inlineRem default), so rem values silently shrink ~12% in the app.
 *   - Line heights stay absolute px. RN's lineHeight is in points, so a
 *     unitless 1.5 does not mean what it means in CSS.
 *
 * CommonJS on purpose: Expo's tailwind.config.js is CJS, and .cjs stays
 * requirable from the frontend package even though it is "type": "module".
 */

/**
 * Named brand colours. Emitted as --color-* in the web @theme block, which is
 * what makes the utility classes (bg-primary, text-negative, ...) exist, and
 * spread into theme.extend.colors for the app so the same classes exist there.
 */
// Owner-approved palette exported on 11 November 2026 and adopted on 12 November.
const approvedPalette = require('./final-palette.json').colors;
const nearBlack = approvedPalette['brand.3'];

const colors = {
  'near-black': nearBlack,
  'white-muted': approvedPalette['brand.9'],
  primary: '#243AFB',
  'primary-dark': '#1212B4',
  'primary-light': '#3067FD',
  // Readable informational accents on light and dark content panels.
  info: '#1D4ED8',
  'info-light': '#93B4FF',
  // The circle fill in the booking confirmation's Success.json animation.
  'booking-success': '#16A34A',
  // Opaque success surfaces pair with on-primary in either appearance.
  'success-fill': approvedPalette['status.success'],
  negative: '#B91C1C',
  'negative-dark': '#7A0F0F',
  'negative-light': '#E86A6A',
  // Quiet content-panel tones derived from the RCS blue and cool dark surfaces.
  'pastel-primary': '#E5E9FF',
  'pastel-teal': '#DFF3EF',
  'pastel-violet': '#EEE8FA',
  'pastel-sand': '#F3EEDD',
};

/**
 * Surface and text variables, consumed raw as var(--background-primary) and
 * friends rather than through utility classes. Dark is the default theme.
 * These are emitted verbatim into :root, so the ~600 existing var() call
 * sites on the website keep resolving unchanged.
 */
const surfaces = {
  'background-muted': approvedPalette['foundation.2.dark'],
  'background-panel': approvedPalette['page.0.2'],
  'background-primary': approvedPalette['foundation.7.dark'],
  background: nearBlack,
  'input-background': approvedPalette['legacy.input-background'],
  'input-border': 'rgba(255,255,255,0.3)',
  'input-placeholder': 'rgba(255,255,255,0.42)',
  foreground: '#ffffff',
  'foreground-muted': approvedPalette['foundation.2.light'],

  text: '#ffffff',
  'text-muted': approvedPalette['brand.9'],
  'text-foreground': '#000000',
  'text-muted-foreground': approvedPalette['brand.9'],
};

// Shared semantic roles for website CSS and native component color props.
const schemeRoles = {
  canvas: 'foundation.0', immersive: 'foundation.0', surface: 'foundation.1', surfaceMuted: 'foundation.2', surfaceRaised: 'foundation.3',
  ink: 'foundation.4', inkMuted: 'foundation.5', borderUi: 'foundation.6', strong: 'foundation.7', onStrong: 'foundation.8',
  inputBackground: 'foundation.9', inputBorder: 'input.border', inputFocusBorder: 'input.focus-border',
  inputDisabledBackground: 'input.disabled-background', inputDisabledBorder: 'input.disabled-border',
};
const schemes = Object.fromEntries(['light', 'dark'].map(scheme => [
  scheme,
  Object.fromEntries(Object.entries(schemeRoles).map(([name, role]) => [
    name, approvedPalette[`${role}.${scheme}`],
  ])),
]));

/**
 * Font stacks, web only. The browser walks the list and falls back; the app has
 * no fallback chain and no font matching, so it uses fontCuts instead.
 */
const fontFamily = {
  sans: ['RCS Allo', 'Poppins', 'sans-serif'],
};

/**
 * One family name per RCS Allo file, app only. The web can ask for "RCS Allo" at
 * weight 600 and let the browser pick the face; React Native has no such
 * matching, so every cut has to be its own family.
 *
 * These are the *chosen* names, not names read out of the font files — every
 * .ttf reports the same typographic family ("RCS Allo") and differs only by
 * subfamily. Loading them through expo-font's useFonts makes the key below the
 * family name on iOS, Android and web alike, which the expo-font config plugin
 * would not: it takes the family from the filename on Android but from the file
 * on iOS, so iOS would collapse them into one.
 *
 * RCS Allo (tools/fonts) replaced PP Mori with five real weights, so the app and
 * the site now share Light, Regular, SemiBold, Bold and Black.
 *
 * driver-app/src/theme/fonts.ts holds the matching require() map — the paths
 * have to be literals for Metro, so the two lists are kept in step by hand.
 */
const fontCuts = {
  light: 'RCSAllo-Light',
  'light-italic': 'RCSAllo-LightItalic',
  regular: 'RCSAllo-Regular',
  'regular-italic': 'RCSAllo-RegularItalic',
  semibold: 'RCSAllo-SemiBold',
  'semibold-italic': 'RCSAllo-SemiBoldItalic',
  bold: 'RCSAllo-Bold',
  'bold-italic': 'RCSAllo-BoldItalic',
  black: 'RCSAllo-Black',
  'black-italic': 'RCSAllo-BlackItalic',
};

/**
 * Type scale. Sizes are px here because that is what the app needs — NativeWind's
 * inlineRem is 14, so a rem value silently renders ~12% smaller than the same
 * value on the web. build-css.cjs divides by 16 on the way out so the website
 * still gets rem and keeps honouring the reader's browser font size; the app
 * config takes these px verbatim.
 *
 * xs..4xl deliberately hold Tailwind's own default values. The website was
 * already rendering at them implicitly, so naming them here changes nothing on
 * the site and only stops the app shrinking.
 *
 * letterSpacing is web-only: RN takes points, not em, so the app config drops
 * it rather than applying it at the wrong scale.
 */
const fontSize = {
  xs: { size: '12px', lineHeight: '16px' },
  sm: { size: '14px', lineHeight: '20px' },
  base: { size: '16px', lineHeight: '24px' },
  lg: { size: '18px', lineHeight: '28px' },
  xl: { size: '20px', lineHeight: '28px' },
  '2xl': { size: '24px', lineHeight: '32px', letterSpacing: '-0.01em' },
  '3xl': { size: '30px', lineHeight: '36px', letterSpacing: '-0.02em' },
  '4xl': { size: '36px', lineHeight: '40px', letterSpacing: '-0.02em' },

  /**
   * Driver-app additions. Neither name exists in Tailwind's default scale, so
   * the website is untouched by them.
   *
   * fare  — the figure a driver decides a job on, at the one size where RCS Allo
   *         Light reads as a display cut rather than thin body text.
   * plate — registration numbers and deposits: wide-tracked so a string of
   *         digits reads as data instead of prose. Never use it for a payout;
   *         money in and money out must not share a treatment.
   */
  fare: { size: '44px', lineHeight: '46px', letterSpacing: '-0.03em' },
  plate: { size: '22px', lineHeight: '26px', letterSpacing: '0.08em' },
};

// Map-backed ride chrome uses the established website sheet language on both platforms.
const rideChrome = {
  background: surfaces.background,
  foreground: surfaces.text,
  handle: 'rgba(255,255,255,0.3)',
  sheetShadow: 'inset 0px 2px 4px rgba(255,255,255,0.25), 0px 0px 90px 25px rgba(0,0,0,0.25)',
};

// Short, interruptible control feedback. Easing is Emil's strong UI ease-out.
const motion = {
  feedback: { durationMs: 120, easing: [0.23, 1, 0.32, 1] },
};

module.exports = { colors, surfaces, schemes, approvedPalette, fontFamily, fontCuts, fontSize, rideChrome, motion };
