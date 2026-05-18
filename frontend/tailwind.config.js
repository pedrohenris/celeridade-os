/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Azul Monday.com
        blue: { DEFAULT: '#3B82F6', dark: '#2563EB', light: '#60A5FA' },
        // Amarelo/laranja status
        yellow: { DEFAULT: '#FDAB3D', dark: '#F59E0B' },
        // Body background → muito claro
        black: { DEFAULT: '#F1F5F9' },
        // Superfícies → branco e cinza clarinho
        surface: { DEFAULT: '#FFFFFF', 2: '#F8FAFC' },
        // Texto principal → azul-escuro (dark navy)
        white: { DEFAULT: '#0F172A' },
        // Texto secundário
        gray: { DEFAULT: '#64748B' },
        // Status
        green: { DEFAULT: '#00C875' },
        red: { DEFAULT: '#E2445C' },
        // Bordas → cinza claro visível
        border: { DEFAULT: '#E2E8F0' },
        // Extras
        teal: { DEFAULT: '#14B8A6' },
        purple: { DEFAULT: '#7C3AED' },
      },
      fontFamily: {
        display: ['Inter', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
      },
      borderRadius: {
        card: '12px',
        input: '8px',
        pill: '100px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)',
        'card-hover': '0 4px 16px rgba(0,0,0,0.12)',
      },
    },
  },
  plugins: [],
}
