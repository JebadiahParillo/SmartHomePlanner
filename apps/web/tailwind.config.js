/** @type {import('tailwindcss').Config} */
export default {
  // Resolve globs relative to this file so it works when Vite is started from another directory.
  content: { relative: true, files: ["./index.html", "./src/**/*.{ts,tsx}"] },
  theme: { extend: {} },
  plugins: [],
};
