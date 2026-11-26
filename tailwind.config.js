/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{html,ts}"],
  theme: {
    extend: {
      colors: {
        // Paleta corporativa gamificada
        navy: {
          DEFAULT: '#0B132B',   // Fondo base: azul marino muy oscuro
          deep: '#070D1F',
        },
        surface: {
          DEFAULT: '#1C2541',   // Superficie / zonas: azul pizarra
          light: '#26315A',
          border: '#33406B',
        },
        raspberry: {
          DEFAULT: '#E5383B',   // Acento 1: rojo frambuesa
          light: '#EC5F62',
          dark: '#B82427',
        },
        amber: {
          DEFAULT: '#F39C12',   // Acento 2: amarillo ámbar
          light: '#F6B444',
          dark: '#C47A08',
        },
        smoke: '#F5F3F4',       // Contraste máximo: blanco humo
        // Colores de las 4 respuestas (deben coincidir entre celular y pantalla)
        answer: {
          red: '#E5383B',
          'red-dark': '#9E1E21',
          blue: '#3A7BD5',
          'blue-dark': '#24508F',
          amber: '#F39C12',
          'amber-dark': '#A86A06',
          green: '#21A67A',
          'green-dark': '#146B4E',
        },
      },
      fontFamily: {
        // Fuentes del sistema (sin descargas externas: en iPhone es San Francisco)
        sans: ['system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.92)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.4)' },
          '60%': { opacity: '1', transform: 'scale(1.08)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'glow-pulse': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(229, 56, 59, 0.55)' },
          '50%': { boxShadow: '0 0 0 12px rgba(229, 56, 59, 0)' },
        },
        'glow-amber': {
          '0%, 100%': { boxShadow: '0 0 18px 0 rgba(243, 156, 18, 0.35)' },
          '50%': { boxShadow: '0 0 42px 6px rgba(243, 156, 18, 0.6)' },
        },
        shimmer: {
          from: { backgroundPosition: '200% center' },
          to: { backgroundPosition: '-200% center' },
        },
        shine: {
          '0%': { transform: 'translateX(-120%) skewX(-20deg)' },
          '60%, 100%': { transform: 'translateX(220%) skewX(-20deg)' },
        },
        launch: {
          '0%': { transform: 'translateY(40px) scale(0.6)', opacity: '0' },
          '40%': { transform: 'translateY(-14px) scale(1.1)', opacity: '1' },
          '70%': { transform: 'translateY(4px) scale(0.98)' },
          '100%': { transform: 'translateY(0) scale(1)', opacity: '1' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '25%': { transform: 'rotate(-8deg)' },
          '75%': { transform: 'rotate(8deg)' },
        },
        ripple: {
          '0%': { transform: 'scale(0.6)', opacity: '0.7' },
          '100%': { transform: 'scale(2.4)', opacity: '0' },
        },
        drift: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(6vw, -4vh) scale(1.1)' },
          '66%': { transform: 'translate(-5vw, 3vh) scale(0.95)' },
        },
        'timer-urgent': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.55' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.4s ease-out both',
        'fade-up': 'fade-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) both',
        'scale-in': 'scale-in 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pop-in': 'pop-in 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) both',
        float: 'float 3.5s ease-in-out infinite',
        'glow-pulse': 'glow-pulse 2.2s ease-out infinite',
        'glow-amber': 'glow-amber 2.4s ease-in-out infinite',
        shimmer: 'shimmer 6s linear infinite',
        shine: 'shine 3.2s ease-in-out infinite',
        launch: 'launch 0.9s cubic-bezier(0.22, 1, 0.36, 1) both',
        wiggle: 'wiggle 0.6s ease-in-out infinite',
        ripple: 'ripple 2.4s ease-out infinite',
        drift: 'drift 22s ease-in-out infinite',
        'timer-urgent': 'timer-urgent 0.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
