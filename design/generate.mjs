#!/usr/bin/env node
// The look shared by the iPhone app, the Android app and the web: design/tokens.json → Swift, Kotlin, CSS and the spec's table.
//   node design/generate.mjs           writes the files
//   node design/generate.mjs --check   fails if one doesn't match tokens.json, or if a screen's spec page
//                                      doesn't say how it is on the web (CI)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const at = (path) => new URL(`../${path}`, import.meta.url)
const tokens = JSON.parse(readFileSync(at('design/tokens.json'), 'utf8'))
const { colors, webColors, radius, spacing, evidence } = tokens
const note = 'Generated from design/tokens.json by design/generate.mjs. Don\'t edit.'

const hex = (c) => `0x${c.slice(1).toUpperCase()}`
const swiftNumbers = (name, values, type) =>
  `    enum ${name} {\n${Object.entries(values).map(([k, v]) => `        static let ${k}: ${type(k)} = ${v}`).join('\n')}\n    }`
const swift = `import SwiftUI

/// ${note}
/// The values shared with the web; views read them through \`Theme\`.
enum DesignTokens {
    enum Colors {
${Object.entries(colors).map(([k, c]) => `        static let ${k} = Color(light: ${hex(c.light)}, dark: ${hex(c.dark)}${c.alpha === undefined ? '' : `, alpha: ${c.alpha}`})`).join('\n')}
    }

${swiftNumbers('Radius', radius, () => 'CGFloat')}

${swiftNumbers('Spacing', spacing, () => 'CGFloat')}

${swiftNumbers('Evidence', evidence, (k) => (k.endsWith('Duration') ? 'TimeInterval' : 'CGFloat'))}
}
`

const kotlinColor = (c, mode) => `Color(0x${Math.round((c.alpha ?? 1) * 255).toString(16).toUpperCase().padStart(2, '0')}${c[mode].slice(1).toUpperCase()})`
const kotlinNumbers = (name, values, number) =>
  `    object ${name} {\n${Object.entries(values).map(([k, v]) => `        ${number(k, v)}`).join('\n')}\n    }`
const dp = (k, v) => `val ${k} = ${v}.dp`
const kotlin = `package app.ackshually.viewer.design

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/** ${note} Views read them through [Theme]. */
@Immutable
class DesignColors(
${Object.keys({ ...colors, ...webColors }).map((k) => `    val ${k}: Color,`).join('\n')}
) {
    companion object {
${['light', 'dark'].map((mode) => `        val ${mode} = DesignColors(\n${Object.entries({ ...colors, ...webColors }).map(([k, c]) => `            ${k} = ${kotlinColor(c, mode)},`).join('\n')}\n        )`).join('\n')}
    }
}

object DesignTokens {
${kotlinNumbers('Radius', radius, dp)}

${kotlinNumbers('Spacing', spacing, dp)}

    /** In PDF points, shares and seconds. */
${kotlinNumbers('Evidence', evidence, (k, v) => `const val ${k} = ${v}f`)}
}
`

const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
const css = (c, mode) => c[mode] + (c.alpha === undefined ? '' : Math.round(c.alpha * 255).toString(16).padStart(2, '0'))
const vars = (mode, indent) =>
  Object.entries({ ...colors, ...webColors }).map(([k, c]) => `${indent}--${kebab(k)}: ${css(c, mode)};`).join('\n')
const sizes = [
  ...Object.entries(radius).map(([k, v]) => `  --radius-${kebab(k)}: ${v}px;`),
  ...Object.entries(spacing).map(([k, v]) => `  --space-${kebab(k)}: ${v}px;`),
].join('\n')
const stylesheet = `/* ${note} */
:root {
${sizes}
}
:root, [data-theme="light"] {
  color-scheme: light;
${vars('light', '  ')}
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
${vars('dark', '    ')}
  }
}
[data-theme="dark"] {
  color-scheme: dark;
${vars('dark', '  ')}
}
`

const cell = (c, mode) => `<td><span class="swatch" style="background:${css(c, mode)}"></span><code>${c[mode]}</code>${c.alpha === undefined ? '' : ` ${Math.round(c.alpha * 100)}%`}</td>`
const rows = (set) => Object.entries(set).map(([k, c]) => `  <tr><td>${k}</td>${cell(c, 'light')}${cell(c, 'dark')}<td>${c.use}</td></tr>`).join('\n')
const table = `<div class="tbl"><table>
  <tr><th>Token</th><th>Light</th><th>Dark</th><th>Use</th></tr>
${rows(colors)}
  <tr><th colspan="4">Web and Android: the iPhone uses the system's own</th></tr>
${rows(webColors)}
</table></div>`
const stylePage = readFileSync(at('docs/spec/style.html'), 'utf8').replace(/(<!-- tokens:start[^>]*-->\n)[\s\S]*?(<!-- tokens:end -->)/, (_, a, b) => `${a}${table}\n${b}`)

const files = {
  'App/Sources/DesignSystem/DesignTokens.swift': swift,
  'Android/app/src/main/java/app/ackshually/viewer/design/DesignTokens.kt': kotlin,
  'design/tokens.css': stylesheet,
  'docs/spec/style.html': stylePage,
}

const read = (path) => { try { return readFileSync(at(path), 'utf8') } catch { return null } }
const stale = Object.entries(files).filter(([path, text]) => read(path) !== text)
if (process.argv.includes('--check')) {
  for (const [path] of stale) console.error(`${path} doesn't match design/tokens.json: run node design/generate.mjs`)
  const silent = readdirSync(at('docs/spec/screens')).filter((f) => f.endsWith('.html')
    && !readFileSync(at(`docs/spec/screens/${f}`), 'utf8').includes('<section class="onweb">'))
  for (const f of silent) console.error(`docs/spec/screens/${f} has no "On the web" part`)
  process.exit(stale.length + silent.length ? 1 : 0)
}
for (const [path, text] of stale) { writeFileSync(at(path), text); console.log(`wrote ${path}`) }
