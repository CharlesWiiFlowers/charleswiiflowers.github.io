import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import siteConfig from './src/data/config.json'

// Injects the theme defaults from src/data/config.json into the pre-paint
// script in index.html, so the first frame already uses the right theme.
function themeDefaults(): Plugin {
  const listed = siteConfig.theme.families.filter((id) => id in siteConfig.families)
  const families = listed.length > 0 ? listed : Object.keys(siteConfig.families)
  const colors = Object.fromEntries(
    families.map((id) => [id, siteConfig.families[id as keyof typeof siteConfig.families].themeColor]),
  )
  return {
    name: 'theme-defaults',
    transformIndexHtml: (html) =>
      html
        .replace('__THEME_DEFAULT__', siteConfig.theme.default)
        .replace('__THEME_FAMILIES__', JSON.stringify(families))
        .replace('__THEME_COLORS__', JSON.stringify(colors)),
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), themeDefaults()],
  server: {
    host: "0.0.0.0",
    port: 5173,
  }
})
