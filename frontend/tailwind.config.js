/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Azul AI Start (design system Celeridade)
        blue: { DEFAULT: '#2222FF', dark: '#0707A9', light: '#5B5BFF' },
        // Amarelo de marca
        yellow: { DEFAULT: '#FFD000', dark: '#E6B800' },
        // Body background → claro com leve tom
        black: { DEFAULT: '#F6F7FB' },
        // Superfícies → branco e cinza clarinho
        surface: { DEFAULT: '#FFFFFF', 2: '#F6F7FB' },
        // Texto principal → quase preto (ink)
        white: { DEFAULT: '#11121A' },
        // Texto secundário
        gray: { DEFAULT: '#72758A' },
        // Status
        green: { DEFAULT: '#19C37D' },
        red: { DEFAULT: '#FF4D6D' },
        // Bordas
        border: { DEFAULT: '#E8E9F2' },
        // Extras
        teal: { DEFAULT: '#14B8A6' },
        purple: { DEFAULT: '#7C3CFF' },
      },
      fontFamily: {
        display: ['Inter', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
      },
      borderRadius: {
        card: '18px',
        input: '13px',
        pill: '100px',
      },
      boxShadow: {
        card: '0 12px 40px rgba(17,18,26,0.06)',
        'card-hover': '0 20px 60px rgba(17,18,26,0.10)',
      },
    },
  },
  plugins: [],
}
