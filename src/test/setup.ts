import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
})

if (typeof window !== 'undefined' && !window.scrollTo) {
  window.scrollTo = vi.fn()
} else if (typeof window !== 'undefined') {
  window.scrollTo = vi.fn()
}
