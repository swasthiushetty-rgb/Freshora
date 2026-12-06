/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', ':is(.dark, .admin-dark)'],
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#142D4B',
        yellow: {
          DEFAULT: '#F5B51B',
          pale: '#FFF0C5',
        },
        cream: '#FFF9F0',
        peach: '#FBE8DF',
        beige: '#EDE4D6',
        body: '#252B35',
        muted: '#77736D',
        brand: {
          green: '#276738',
          leaf: '#57864D',
          orange: '#E87722',
        },
        status: {
          success: '#27834E',
          error: '#C94D43',
        },
      },
      fontFamily: {
        heading: ['"Nunito Sans"', 'system-ui', 'sans-serif'],
        serif: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
