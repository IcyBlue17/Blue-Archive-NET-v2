const PALETTES: ReadonlyArray<[string, string, string]> = [
  ['#0ea5e9', '#1d4ed8', '#e0f2fe'],
  ['#8b5cf6', '#4c1d95', '#ede9fe'],
  ['#ec4899', '#9d174d', '#fce7f3'],
  ['#eab308', '#a16207', '#fef9c3'],
  ['#10b981', '#065f46', '#d1fae5'],
  ['#f97316', '#9a3412', '#ffedd5'],
  ['#06b6d4', '#155e75', '#cffafe'],
  ['#6366f1', '#312e81', '#e0e7ff'],
]

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function toDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function avatarSvg(seed: number, initials: string): string {
  const [c1, c2, text] = PALETTES[Math.abs(seed) % PALETTES.length]
  const label = esc(initials.slice(0, 2).toUpperCase())
  return toDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>` +
      `</linearGradient></defs>` +
      `<rect width="128" height="128" rx="24" fill="url(#g)"/>` +
      `<circle cx="104" cy="24" r="36" fill="#fff" fill-opacity="0.08"/>` +
      `<text x="64" y="74" text-anchor="middle" fill="${text}" font-family="Inter,system-ui,sans-serif" font-size="44" font-weight="600" letter-spacing="-1">${label}</text>` +
      `</svg>`,
  )
}

export function coverSvg(id: number, title: string, tag?: string): string {
  const [c1, c2] = PALETTES[Math.abs(id) % PALETTES.length]
  const short = esc(title.slice(0, 14))
  const badge = esc(tag ?? `#${id}`)
  return toDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>` +
      `</linearGradient></defs>` +
      `<rect width="160" height="160" fill="url(#g)"/>` +
      `<path d="M0 40H160M0 80H160M0 120H160M40 0V160M80 0V160M120 0V160" stroke="#fff" stroke-opacity="0.08" stroke-width="1"/>` +
      `<circle cx="122" cy="38" r="42" fill="#fff" fill-opacity="0.1"/>` +
      `<rect x="12" y="12" width="52" height="20" rx="4" fill="#000" fill-opacity="0.35"/>` +
      `<text x="20" y="26" fill="#fff" font-family="JetBrains Mono,monospace" font-size="10" font-weight="600">${badge}</text>` +
      `<rect x="0" y="114" width="160" height="46" fill="#000" fill-opacity="0.45"/>` +
      `<text x="12" y="142" fill="#fff" font-family="Inter,system-ui,sans-serif" font-size="13" font-weight="600">${short}</text>` +
      `</svg>`,
  )
}

export function photoSvg(index: number, title: string, score: string): string {
  const [c1, c2] = PALETTES[(index + 2) % PALETTES.length]
  return toDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>` +
      `</linearGradient></defs>` +
      `<rect width="480" height="320" fill="url(#g)"/>` +
      `<rect x="20" y="20" width="440" height="280" rx="12" fill="#09090b" fill-opacity="0.55" stroke="#fff" stroke-opacity="0.18"/>` +
      `<text x="40" y="64" fill="#a1a1aa" font-family="JetBrains Mono,monospace" font-size="12">MAIMAI DX PHOTO #${index + 1}</text>` +
      `<text x="40" y="146" fill="#fff" font-family="Inter,system-ui,sans-serif" font-size="26" font-weight="700">${esc(title)}</text>` +
      `<text x="40" y="200" fill="#38bdf8" font-family="JetBrains Mono,monospace" font-size="34" font-weight="700">${esc(score)}</text>` +
      `<text x="40" y="268" fill="#d4d4d8" font-family="Inter,system-ui,sans-serif" font-size="13">Blue Archive NET · Demo Capture</text>` +
      `</svg>`,
  )
}
