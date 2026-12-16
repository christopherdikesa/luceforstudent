import type { Config } from 'tailwindcss'
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ink: '#1F3150', cream: '#F7F5EE', line: '#E6E1D3', muted: '#5A6680', leaf: '#2E7D3A', leafsoft: '#E4F2E3', sky: '#E6EEF7' },
      fontFamily: { sans: ['Nunito', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
export default config
