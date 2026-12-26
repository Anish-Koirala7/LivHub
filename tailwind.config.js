/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Figtree Variable"', '"Segoe UI"', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Neutrals with a little of the accent in them
        gray: {
          50: '#f6f8f7', 100: '#edf1ef', 200: '#dde4e1', 300: '#c3ceca', 400: '#93a29d', 500: '#64736e',
          600: '#4e5d58', 700: '#35413d', 800: '#1f2927', 900: '#161e1c', 950: '#0e1413',
        },
        primary: {
          50: '#edfaf6', 100: '#d2f2e8', 200: '#a8e4d3', 300: '#72cfb8', 400: '#3fb398', 500: '#1f977f',
          600: '#147a67', 700: '#136254', 800: '#134e45', 900: '#12413a',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(22,30,28,0.05)',
        lift: '0 10px 28px -8px rgba(22,30,28,0.22)',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        rise: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: { 'fade-in': 'fadeIn 0.2s ease-out', rise: 'rise 0.2s ease-out' },
    },
  },
  plugins: [],
};
