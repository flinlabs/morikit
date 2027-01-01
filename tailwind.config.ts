import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // The wide layout (four lineup cards in a row, two-column lists) starts
      // at 1150px instead of Tailwind's 1280px. A 1920px laptop at 150% display
      // scaling is 1280px wide before the browser takes any of it, so the wide
      // layout never showed there.
      screens: {
        xl: "1150px",
      },
      // The families are loaded in app/layout.tsx and named in app/globals.css.
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
    },
  },
  plugins: [],
};
export default config;
