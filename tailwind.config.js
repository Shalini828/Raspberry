/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          orange: '#FC8019',
          'orange-hover': '#E36B07',
          'orange-light': '#FFF3E8',
          'orange-muted': '#FDE1C6',
        },
        surface: {
          canvas: '#FAF8F5',
          card: '#FFFFFF',
          subtle: '#F4F1EC',
          border: '#E8E3DC',
        },
        ink: {
          primary: '#1C1C1E',
          secondary: '#4A4A52',
          muted: '#7A7A85',
        },
        status: {
          success: '#16A34A',
          'success-bg': '#DCFCE7',
          warning: '#D97706',
          'warning-bg': '#FEF3C7',
          danger: '#DC2626',
          'danger-bg': '#FEE2E2',
          info: '#2563EB',
          'info-bg': '#DBEAFE',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px rgba(28, 28, 30, 0.05)',
        card: '0 4px 20px rgba(28, 28, 30, 0.06)',
        elevated: '0 10px 30px rgba(28, 28, 30, 0.10)',
      },
    },
  },
  plugins: [],
};
