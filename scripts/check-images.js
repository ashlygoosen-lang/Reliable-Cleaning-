// Warns when the design photos are Git LFS pointer stubs instead of real images.
import { readdirSync, readFileSync } from 'node:fs'
const dir = new URL('../client/public/images/', import.meta.url)
const stubs = readdirSync(dir).filter((f) => readFileSync(new URL(f, dir)).subarray(0, 40).toString().startsWith('version https://git-lfs'))
if (stubs.length) {
  console.warn(`\n⚠  ${stubs.length} photo(s) in client/public/images are Git LFS pointers, not images: ${stubs.join(', ')}`)
  console.warn('   Replace them with the real files (same names). The site shows a "Photo unavailable" panel until then.\n')
}
