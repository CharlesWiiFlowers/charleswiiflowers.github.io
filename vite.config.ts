import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import siteConfig from './src/data/config.json'

function isDraftMarkdown(raw: string): boolean {
  const normalized = raw.replace(/\r\n/g, '\n')
  if (!normalized.startsWith('---\n')) return false
  const endIndex = normalized.indexOf('\n---', 4)
  if (endIndex === -1) return false
  const headerBlock = normalized.slice(4, endIndex)
  let draft = false
  for (const line of headerBlock.split('\n')) {
    if (/^\s/.test(line)) continue
    const match = /^draft\s*:\s*(true|false)\s*(?:#.*)?$/i.exec(line)
    if (match) {
      draft = match[1].toLowerCase() === 'true'
    }
  }
  return draft
}

// Strips unpublished Knowledge Base drafts (draft: true) at build/load time so
// their text is never embedded in the deployed JavaScript bundle.
function excludeDraftKnowledgeBase(): Plugin {
  return {
    name: 'exclude-draft-knowledge-base',
    enforce: 'pre',
    load(id) {
      if (!id.endsWith('.md?raw')) return null
      const filePath = id.slice(0, -'?raw'.length)
      const normalizedPath = filePath.replace(/\\/g, '/')
      if (!normalizedPath.includes('/src/content/knowledge-base/')) return null
      if (!existsSync(filePath)) return null
      const raw = readFileSync(filePath, 'utf8')
      if (isDraftMarkdown(raw)) {
        return 'export default "---\\ndraft: true\\n---\\n";'
      }
      return null
    },
  }
}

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
  plugins: [excludeDraftKnowledgeBase(), react(), themeDefaults(), githubPagesSpaFallback()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
