import { fileURLToPath } from "node:url";

// Point Tailwind at its config explicitly so it is found regardless of the working directory.
export default {
  plugins: {
    tailwindcss: { config: fileURLToPath(new URL("./tailwind.config.js", import.meta.url)) },
    autoprefixer: {},
  },
};
