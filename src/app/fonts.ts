import localFont from 'next/font/local';

/**
 * SohCahToa Holdings type system — four families, each exposed as a CSS variable.
 *
 *   --font-body     DM Sans          body / UI text (also Tailwind's `font-sans` default)
 *   --font-display  Cabinet Grotesk  display / stepper labels
 *   --font-accent   Instrument Serif italic accent word, one per page, brand orange
 *   --font-numeric  Space Grotesk    numeric / stat figures
 *
 * All four are self-hosted from `src/assets/fonts` via `next/font/local`, so they
 * never depend on reaching fonts.googleapis.com (dev offline / behind a proxy used
 * to silently fall back to system fonts). The DM Sans / Space Grotesk / Instrument
 * Serif files are the exact woff2 files next/font/google produced for this project
 * (Latin subset, variable weight axes), so rendering is unchanged.
 */

// Body / UI. Variable font — serves the full 100–1000 weight axis.
export const fontBody = localFont({
  src: [{ path: '../assets/fonts/DMSans-Variable.woff2', weight: '100 1000', style: 'normal' }],
  display: 'swap',
  variable: '--font-body',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

// Italic accent word. Non-variable, italic-only style at weight 400.
export const fontAccent = localFont({
  src: [{ path: '../assets/fonts/InstrumentSerif-Italic.woff2', weight: '400', style: 'italic' }],
  display: 'swap',
  variable: '--font-accent',
  fallback: ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
});

// Numeric / stat figures. Variable font — serves 300–700.
// Split in two like Google serves it: the Latin file, plus a Latin-Extended file that
// holds the naira sign (₦). Browsers fall through per-glyph, so `--font-numeric` lists
// both; the Latin face has no fallback of its own so ₦ reaches the extended face first.
const fontNumericLatin = localFont({
  src: [{ path: '../assets/fonts/SpaceGrotesk-Variable-Latin.woff2', weight: '300 700', style: 'normal' }],
  display: 'swap',
  variable: '--font-numeric-latin',
  adjustFontFallback: false,
  fallback: [],
});

const fontNumericExt = localFont({
  src: [{ path: '../assets/fonts/SpaceGrotesk-Variable-LatinExt.woff2', weight: '300 700', style: 'normal' }],
  display: 'swap',
  variable: '--font-numeric-ext',
  fallback: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
});

// Display / stepper labels. Self-hosted from the licensed project font files.
export const fontDisplay = localFont({
  src: [
    { path: '../assets/fonts/CabinetGrotesk-Regular.woff2', weight: '400', style: 'normal' },
    { path: '../assets/fonts/CabinetGrotesk-Medium.woff2', weight: '500', style: 'normal' },
    { path: '../assets/fonts/CabinetGrotesk-Bold.woff2', weight: '700', style: 'normal' },
    { path: '../assets/fonts/CabinetGrotesk-Extrabold.woff2', weight: '800', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-display',
  fallback: ['ui-sans-serif', 'system-ui', 'Arial', 'sans-serif'],
});

/** Space-separated `.variable` class list for the <html> element. */
export const fontVariables = [
  fontBody.variable,
  fontDisplay.variable,
  fontAccent.variable,
  fontNumericLatin.variable,
  fontNumericExt.variable,
].join(' ');
