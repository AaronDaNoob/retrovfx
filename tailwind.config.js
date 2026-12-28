/** @type {import('tailwindcss').Config} */
// Every colour reads a CSS variable defined in src/index.css (:root), so the
// palette lives in ONE place and `bg-amber/40`-style opacity modifiers still work.
const c = (name) => `rgb(var(--c-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    borderRadius: { none: '0', DEFAULT: '4px', sm: '3px', md: '4px', lg: '6px', full: '9999px' },
    extend: {
      colors: {
        stage: c('stage'),
        bg: c('bg'),
        panel: c('panel'),
        raised: c('raised'),
        line: c('line'),
        strong: c('strong'),
        ink: c('ink'),
        dim: c('dim'),
        faint: c('faint'),
        amber: c('amber'),
        green: c('green'),
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'Liberation Mono', 'monospace'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
