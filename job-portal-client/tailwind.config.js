/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./projects/**/*.{html,ts}",
    "./src/**/*.{html,ts}"
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#bb0020',
          hover: '#9a001a',
          dark: '#4a0033',
        },
        surface: '#fff8f7',
        'auth-input': '#fff0ef',
        'auth-dark': '#281716',
        'auth-muted': '#5c3f3e',
        'auth-border': '#e6bdba',
        content: {
          DEFAULT: '#281716',
          secondary: '#5c3f3e',
          muted: '#9B9B9B',
        },
        border: '#E5E5E5',
        success: '#16A34A',
        warning: '#D97706',
        error: '#DC2626',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'soft': '0 4px 20px -2px rgba(0, 0, 0, 0.05)',
        'btn-primary': '0px 20px 25px -5px rgba(187,0,32,0.2), 0px 8px 10px -6px rgba(187,0,32,0.2)',
      }
    },
  },
  plugins: [],
}
