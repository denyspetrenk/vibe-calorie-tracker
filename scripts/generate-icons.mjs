// Regenerates PWA PNG icons from the SVG sources in public/icons.
// Requires `rsvg-convert` (librsvg) or ImageMagick `magick`/`convert` on PATH.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const iconsDir = join(root, 'public', 'icons')
mkdirSync(iconsDir, { recursive: true })

const jobs = [
  ['icon.svg', 'icon-192.png', 192],
  ['icon.svg', 'icon-512.png', 512],
  ['icon-maskable.svg', 'icon-maskable-512.png', 512],
]

function has(cmd) {
  try {
    execFileSync('sh', ['-c', `command -v ${cmd}`], { stdio: 'ignore' })
    return true
  } catch { return false }
}

const useRsvg = has('rsvg-convert')
if (!useRsvg && !has('magick') && !has('convert')) {
  console.error('Need rsvg-convert or ImageMagick (magick/convert) to generate icons.')
  process.exit(1)
}

for (const [src, out, size] of jobs) {
  const input = join(iconsDir, src)
  const output = join(iconsDir, out)
  if (!existsSync(input)) { console.warn(`missing ${input}`); continue }
  if (useRsvg) {
    execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size), input, '-o', output], { stdio: 'inherit' })
  } else {
    const bin = has('magick') ? 'magick' : 'convert'
    execFileSync(bin, [input, '-resize', `${size}x${size}`, output], { stdio: 'inherit' })
  }
  console.log(`✓ ${out} (${size}×${size})`)
}
