/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: { mono: ['JetBrains Mono', 'Fira Code', 'monospace'] },
      colors: {
        // Το θέμα του χρήστη (src/theme.ts)
        ...Object.fromEntries(['edit','side','bar','term','rule','hover','ink','mute','go','on-go','kw','op','num','str','com','bad','ok','now']
          .map(name => [name, `var(--${name})`])),
        brand: { 50:'#eff6ff', 100:'#dbeafe', 500:'#3b82f6', 600:'#2563eb', 700:'#1d4ed8', 900:'#1e3a8a' }
      }
    }
  },
  plugins: []
}
