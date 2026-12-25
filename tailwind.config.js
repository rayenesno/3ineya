/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#12294d',
          light: '#1e3a6b',
          dark: '#0b1b36',
        },
        green: {
          DEFAULT: '#16a34a',
          dark: '#15803d',
        },
        orange: {
          DEFAULT: '#ea7a1e',
          dark: '#c2590a',
        },
        red: {
          DEFAULT: '#dc2626',
          dark: '#b91c1c',
        },
      },
      fontFamily: {
        sans: ['Tajawal', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
