/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        actuarial: {
          navy: "#0F3D5E",
          navyDark: "#0B2D45",
          teal: "#0D9488",
          amber: "#B45309",
          crimson: "#991B1B",
        },
      },
    },
  },
  plugins: [],
};
