/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#0B3B8C",
        "primary-hover": "#082D6B",
        teal: "#0A6680",
        "teal-hover": "#085166",
        telemed: "#E8601A",
        "soft-tint": "#EEF4F9",
      },
      fontFamily: {
        sans: ["Outfit", "Plus Jakarta Sans", "Inter", "sans-serif"],
      },
    },
  },
  plugins: [],
};
