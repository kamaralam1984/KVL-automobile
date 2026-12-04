import type { Config } from "tailwindcss";
const config: Config = { content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { ink: "#20252A", muted: "#737A80", canvas: "#F4F3EF", accent: "#A58B62" }, boxShadow: { soft: "0 14px 40px rgba(35,39,42,.06)" } } }, plugins: [] };
export default config;
