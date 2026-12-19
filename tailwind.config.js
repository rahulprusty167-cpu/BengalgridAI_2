/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ocean: {
          twilight: '#03045e',
          french: '#023e8a',
          teal: '#0077b6',
          bluegreen: '#0096c7',
          turquoise: '#00b4d8',
          aqua: '#48cae4',
          frosted: '#90e0ef',
          frosted2: '#ade8f4',
          lightcyan: '#caf0f8',
        },
        brand: {
          50: '#caf0f8',
          100: '#ade8f4',
          200: '#90e0ef',
          300: '#48cae4',
          400: '#00b4d8',
          500: '#0096c7',
          600: '#0077b6',
          700: '#023e8a',
          800: '#03045e',
          900: '#03045e',
        },
        corporate: {
          50: '#effafd',
          100: '#caf0f8',
          200: '#ade8f4',
          300: '#90e0ef',
          400: '#48cae4',
          500: '#0096c7',
          600: '#0077b6',
          700: '#023e8a',
          800: '#03045e',
          900: '#03045e',
        },
        utility: {
          normal: '#059669',
          'normal-bg': '#ecfdf5',
          'normal-border': '#a7f3d0',
          warning: '#d97706',
          'warning-bg': '#fffbeb',
          'warning-border': '#fde68a',
          critical: '#dc2626',
          'critical-bg': '#fef2f2',
          'critical-border': '#fecaca',
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'card': '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)',
        'card-hover': '0 4px 6px -1px rgba(0, 0, 0, 0.07), 0 2px 4px -2px rgba(0, 0, 0, 0.05)',
        'dropdown': '0 10px 15px -3px rgba(0, 0, 0, 0.08), 0 4px 6px -4px rgba(0, 0, 0, 0.04)',
      }
    },
  },
  plugins: [],
}

