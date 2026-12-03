/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF8F5',
        terracotta: {
          DEFAULT: '#C98275',
          dark: '#B56E61',
          light: '#DFABA2',
        },
        sage: {
          DEFAULT: '#A8B5A0',
          dark: '#8C9B83',
          light: '#D3DDD0',
        },
        blush: {
          DEFAULT: '#E8C5C1',
          soft: '#F5E6E4',
        },
        ink: {
          DEFAULT: '#393633',
          muted: '#736D67',
          subtle: '#9E9790',
        },
        card: '#FFFFFF',
        muted: '#EDE9E3',
        border: '#E6E0D8',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Instrument Serif"', '"Playfair Display"', 'Georgia', 'serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem',
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(57, 54, 51, 0.05), 0 2px 6px -1px rgba(57, 54, 51, 0.03)',
        card: '0 1px 3px rgba(57, 54, 51, 0.04), 0 8px 24px -4px rgba(57, 54, 51, 0.05)',
        float: '0 12px 32px -4px rgba(57, 54, 51, 0.10)',
      },
      keyframes: {
        'heart-pop': {
          '0%': { transform: 'scale(1)' },
          '35%': { transform: 'scale(1.35)' },
          '70%': { transform: 'scale(0.92)' },
          '100%': { transform: 'scale(1)' },
        },
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'heart-pop': 'heart-pop 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        'fade-up': 'fade-up 0.25s ease-out',
      },
    },
  },
  plugins: [],
};
