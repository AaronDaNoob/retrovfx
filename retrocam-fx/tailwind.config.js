/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    borderRadius: { none: '0', DEFAULT: '2px', sm: '2px', md: '2px', lg: '2px', full: '9999px' },
    extend: {
      colors: {
        bg: '#0D0D0D',
        panel: '#141414',
        raised: '#1B1B1B',
        line: '#262626',
        ink: '#E8E8E8',
        dim: '#8A8A8A',
        faint: '#5A5A5A',
        amber: '#E0A526',
      },
      fontFamily: {
        display: ['VT323', 'ui-monospace', 'Menlo', 'Consolas', 'monospace'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'Liberation Mono', 'monospace'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
