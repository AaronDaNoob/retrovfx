/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    borderRadius: { none: '0', DEFAULT: '2px', sm: '2px', md: '2px', lg: '2px', full: '9999px' },
    extend: {
      colors: {
        bg: '#08090A',
        panel: '#101214',
        raised: '#17191C',
        line: '#292D31',
        ink: '#EDF0F2',
        dim: '#98A0A8',
        faint: '#626A72',
        amber: '#F0B429',
      },
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'Liberation Mono', 'monospace'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
