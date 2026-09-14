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
        // Body background → transparente (o céu de nuvens aparece atrás)
        black: { DEFAULT: 'transparent' },
        // Superfícies → VIDRO translúcido (glassmorphism com profundidade)
        surface: { DEFAULT: '#FFFFFF', 2: '#F4F6FA' },
        // Texto principal → tinta navy profunda (contraste máximo no claro)
        white: { DEFAULT: '#0F1B2D' },
        // Texto secundário (mais firme)
        gray: { DEFAULT: '#44506A' },
        // Status
        green: { DEFAULT: '#0FA968' },
        red: { DEFAULT: '#E9385C' },
        // Bordas → ARO DE LUZ do vidro (sem contorno cinza)
        border: { DEFAULT: '#E3E9F3' },
        // Extras
        teal: { DEFAULT: '#14B8A6' },
        purple: { DEFAULT: '#7C3CFF' },
      },
      fontFamily: {
        display: ['Inter', 'Outfit', 'sans-serif'],
        body: ['Poppins', 'Outfit', 'sans-serif'],
        sans: ['Poppins', 'Outfit', 'sans-serif'],
      },
      borderRadius: {
        card: '22px',
        input: '14px',
        pill: '100px',
      },
      boxShadow: {
        card: '0 8px 32px rgba(31,56,100,0.14), inset 0 1px 0 rgba(255,255,255,0.85)',
        'card-hover': '0 18px 48px rgba(31,56,100,0.22), inset 0 1px 0 rgba(255,255,255,0.95)',
      },
    },
  },
  plugins: [],
}
