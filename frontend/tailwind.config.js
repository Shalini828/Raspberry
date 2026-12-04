/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          orange: 'rgb(var(--brand-orange) / <alpha-value>)',
          'orange-strong': 'rgb(var(--brand-orange-strong) / <alpha-value>)',
          'orange-hover': 'rgb(var(--brand-orange-hover) / <alpha-value>)',
          'orange-light': 'rgb(var(--brand-orange-light) / <alpha-value>)',
          'orange-muted': 'rgb(var(--brand-orange-muted) / <alpha-value>)',
        },
        surface: {
          canvas: 'rgb(var(--surface-canvas) / <alpha-value>)',
          card: 'rgb(var(--surface-card) / <alpha-value>)',
          subtle: 'rgb(var(--surface-subtle) / <alpha-value>)',
          border: 'rgb(var(--surface-border) / <alpha-value>)',
        },
        ink: {
          primary: 'rgb(var(--ink-primary) / <alpha-value>)',
          secondary: 'rgb(var(--ink-secondary) / <alpha-value>)',
          muted: 'rgb(var(--ink-muted) / <alpha-value>)',
        },
        status: {
          success: 'rgb(var(--status-success) / <alpha-value>)',
          'success-bg': 'rgb(var(--status-success-bg) / <alpha-value>)',
          warning: 'rgb(var(--status-warning) / <alpha-value>)',
          'warning-bg': 'rgb(var(--status-warning-bg) / <alpha-value>)',
          danger: 'rgb(var(--status-danger) / <alpha-value>)',
          'danger-bg': 'rgb(var(--status-danger-bg) / <alpha-value>)',
          info: 'rgb(var(--status-info) / <alpha-value>)',
          'info-bg': 'rgb(var(--status-info-bg) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px rgb(var(--ink-primary) / 0.05)',
        card: '0 4px 20px rgb(var(--ink-primary) / 0.06)',
        elevated: '0 10px 30px rgb(var(--ink-primary) / 0.10)',
      },
      borderRadius: {
        control: '0.75rem',
        card: '1rem',
        panel: '1.25rem',
      },
      fontSize: {
        label: ['0.875rem', { lineHeight: '1.25rem' }],
      },
    },
  },
  plugins: [],
};
