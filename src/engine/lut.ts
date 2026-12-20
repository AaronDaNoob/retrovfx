export interface CubeLut {
  size: number
  data: Uint8Array
  title: string
}

export function parseCubeLut(text: string): CubeLut {
  const lines = text.split(/\r?\n/)
  let size = 32
  let title = 'Custom LUT'
  const rgbValues: number[] = []

  for (let line of lines) {
    line = line.trim()
    if (!line || line.startsWith('#')) continue
    if (line.startsWith('TITLE')) {
      const match = line.match(/"([^"]*)"/) || line.match(/'([^']*)'/)
      if (match) title = match[1]
      continue
    }
    if (line.startsWith('LUT_3D_SIZE')) {
      const parts = line.split(/\s+/)
      if (parts[1]) size = parseInt(parts[1], 10) || 32
      continue
    }
    if (line.startsWith('DOMAIN_MIN') || line.startsWith('DOMAIN_MAX')) {
      continue
    }
    const parts = line.split(/\s+/)
    if (parts.length >= 3) {
      const r = parseFloat(parts[0])
      const g = parseFloat(parts[1])
      const b = parseFloat(parts[2])
      if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
        rgbValues.push(
          Math.max(0, Math.min(255, Math.round(r * 255))),
          Math.max(0, Math.min(255, Math.round(g * 255))),
          Math.max(0, Math.min(255, Math.round(b * 255)))
        )
      }
    }
  }

  const expectedCount = size * size * size * 3
  if (rgbValues.length !== expectedCount) {
    throw new Error(`Invalid .cube LUT file: expected ${expectedCount} values for size ${size}, got ${rgbValues.length}`)
  }

  return {
    size,
    data: new Uint8Array(rgbValues),
    title,
  }
}
