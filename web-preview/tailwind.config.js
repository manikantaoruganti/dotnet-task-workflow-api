/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#171717',
        surface: '#262626',
        borderline: '#2F2F2F',
        primary: '#9E7FFF',
        secondary: '#38bdf8',
        accent: '#f472b6',
        success: '#10b981',
        warning: '#f59e0b',
        danger: '#ef4444',
        ink: '#FFFFFF',
        muted: '#A3A3A3',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(158, 127, 255, 0.25), 0 12px 36px -12px rgba(158, 127, 255, 0.28)',
        card: '0 10px 30px -15px rgba(0, 0, 0, 0.65)',
      },
    },
  },
  plugins: [],
};
