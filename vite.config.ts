import { copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import siteConfig from './src/data/config.json'

function normalizeBase(raw?: string): string {
  if (!raw || raw.trim() === '' || raw.trim() === '/') {
    return '/'
  }
  const trimmed = raw.trim().replace(/^\/+|\/+$/g, '')
  return `/${trimmed}/`
}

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

// Copies dist/index.html to dist/404.html so GitHub Pages serves the SPA
// on direct navigation or refresh of nested routes (root or subpath).
function githubPagesSpaFallback(): Plugin {
  let outDir = 'dist'
  return {
    name: 'github-pages-spa-fallback',
    configResolved(config) {
      outDir = config.build.outDir
    },
    closeBundle() {
      const indexPath = resolve(outDir, 'index.html')
      const fallbackPath = resolve(outDir, '404.html')
      if (existsSync(indexPath)) {
        copyFileSync(indexPath, fallbackPath)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: normalizeBase(process.env.VITE_BASE_PATH),
  plugins: [react(), themeDefaults(), githubPagesSpaFallback()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
