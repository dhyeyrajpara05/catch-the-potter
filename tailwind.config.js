/** @type {import('tailwindcss').Config} */
const v = (n) => `rgb(var(--${n}) / <alpha-value>)`;
// deep, foam and aqua follow the player's house (see index.css). kelp = go/success, coral = danger, brass = gold.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        house: { DEFAULT: v("house"), dark: v("house-dark"), trim: v("trim") },
        deep: { DEFAULT: v("deep"), 700: v("deep-700"), 600: v("deep-600"), 500: v("deep-500") },
        foam: v("foam"),
        aqua: { DEFAULT: v("aqua"), 200: v("aqua-200"), 400: v("aqua-400") },
        kelp: { DEFAULT: "#3E9B2F", 600: "#2F7A24", 300: "#8FD46B", 100: "#E1F4D6" },
        brass: { DEFAULT: "#FFC83D", 600: "#8F5E00", 100: "#FFF0C2" },
        fin: { DEFAULT: "#6B6878", 300: "#A9A6B4", 200: "#D3D0DA" },
        coral: { DEFAULT: "#D23A2E", 100: "#FCE0DC" },
      },
      fontFamily: {
        display: ['"Lilita One"', "system-ui", "sans-serif"],
        sans: ['"Nunito"', "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
