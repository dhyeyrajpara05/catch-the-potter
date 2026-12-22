/** @type {import('tailwindcss').Config} */
const v = (n) => `rgb(var(--${n}) / <alpha-value>)`;
// deep, foam and aqua follow the player's house (see index.css). kelp = go/success, coral = danger, brass = gold.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Text and icons follow the surface they sit on; see --ink in index.css.
      textColor: { deep: v("ink"), kelp: { DEFAULT: v("good"), 600: v("good"), 300: "#8FCD82" }, coral: v("bad"), brass: { DEFAULT: "#E9C679", 600: v("amber") } },
      colors: {
        house: { DEFAULT: v("house"), dark: v("house-dark"), trim: v("trim") },
        deep: { DEFAULT: v("deep"), 700: v("deep-700"), 600: v("deep-600"), 500: v("deep-500") },
        foam: v("foam"),
        line: v("line"),
        aqua: { DEFAULT: v("aqua"), 200: v("aqua-200"), 400: v("aqua-400") },
        kelp: { DEFAULT: "#3C6B38", 600: "#2B5029", 300: "#8FCD82", 100: "#CBD3A2" },
        brass: { DEFAULT: "#D9B566", 600: "#8F6A24", 100: "#EBD699" },
        fin: { DEFAULT: "#6B5B42", 300: "#A08C66", 200: "#A58C5C" },
        coral: { DEFAULT: "#8E1F17", 100: "#E3BD9E" },
      },
      fontFamily: {
        display: ['"Cinzel"', "Georgia", "serif"],
        sans: ['"Alegreya"', "Georgia", "serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
