/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Hope's Musicbox accent — a warm amber that reads well on dark UIs.
        brand: {
          50: '#fef9e7',
          100: '#fdf0c4',
          200: '#fbe187',
          300: '#f9cd4a',
          400: '#f7b923',
          500: '#e8a012',
          600: '#c47d0d',
          700: '#9a5d0a',
          800: '#714408',
          900: '#4a2c05',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
