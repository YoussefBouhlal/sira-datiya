import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { format } from 'prettier'
import { createServer } from 'vite'

const root = new URL('../', import.meta.url)
const output = new URL('public/builder-thumbnails/', root)
const widths = [640, 1100]
const quality = 90
const languages = ['en', 'fr', 'ar']
const checking = process.argv.includes('--check')
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

async function inputs(path) {
  const entries = await readdir(new URL(path, root), { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory()
        ? inputs(`${path}/${entry.name}`)
        : !entry.name.includes('.test.')
          ? [`${path}/${entry.name}`]
          : [],
    ),
  )
  return nested.flat()
}

const paths = [
  ...(await inputs('src/templates')),
  ...(await inputs('src/domain/cv')),
  ...(await inputs('src/i18n')),
  ...(await inputs('src/assets')),
  'package-lock.json',
  'scripts/generate-builder-thumbnails.mjs',
].sort()
const fingerprint = hash(
  JSON.stringify(
    await Promise.all(
      paths.map(async (path) => [
        path,
        hash(await readFile(new URL(path, root))),
      ]),
    ),
  ),
)
const server = await createServer({
  configFile: false,
  root: fileURLToPath(root),
  plugins: [react()],
  server: { middlewareMode: true, watch: null },
  appType: 'custom',
})
let task
try {
  const { templateRegistry } = await server.ssrLoadModule(
    '/src/templates/registry.ts',
  )
  const expected = templateRegistry.templates
    .flatMap((template) =>
      languages.flatMap((language) =>
        widths.map((width) => `${language}-${template.name}-${width}.webp`),
      ),
    )
    .sort()
  if (checking) {
    const manifest = JSON.parse(
      await readFile(new URL('manifest.json', output), 'utf8'),
    )
    if (manifest.fingerprint !== fingerprint)
      throw new Error(
        'Stale builder thumbnails: run npm run generate:builder-thumbnails',
      )
    if (
      JSON.stringify(Object.keys(manifest.files).sort()) !==
      JSON.stringify(expected)
    )
      throw new Error('Incomplete builder thumbnail coverage')
    for (const filename of expected) {
      const file = manifest.files[filename]
      const bytes = await readFile(new URL(filename, output))
      if (hash(bytes) !== file.sha256 || bytes.length !== file.bytes)
        throw new Error(`Changed builder thumbnail: ${filename}`)
    }
    console.log(
      `Verified ${expected.length} builder thumbnail assets and source fingerprint`,
    )
  } else {
    const { renderToBuffer } = await import('@react-pdf/renderer')
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const { createTemplateSample } = await server.ssrLoadModule(
      '/src/domain/cv/template-sample.ts',
    )
    const files = {}
    await mkdir(output, { recursive: true })
    for (const template of templateRegistry.templates) {
      const Document = await template.load()
      for (const language of languages) {
        const bytes = await renderToBuffer(
          Document({
            cv: createTemplateSample(language),
            appearance: {
              language,
              templateId: template.id,
              accent: '#177568',
              fontSize: 11,
              pageSize: 'A4',
            },
          }),
        )
        task = getDocument({
          data: new Uint8Array(bytes),
          useSystemFonts: true,
          disableFontFace: true,
        })
        const pdf = await task.promise
        const page = await pdf.getPage(1)
        for (const width of widths) {
          const viewport = page.getViewport({
            scale: width / page.getViewport({ scale: 1 }).width,
          })
          const target = pdf.canvasFactory.create(
            width,
            Math.round(viewport.height),
          )
          await page.render({ canvasContext: target.context, viewport }).promise
          const pixels = target.context.getImageData(
            0,
            0,
            width,
            target.canvas.height,
          ).data
          let ink = 0
          for (let offset = 0; offset < pixels.length; offset += 16)
            if (
              pixels[offset + 3] &&
              pixels[offset] < 200 &&
              pixels[offset + 1] < 200 &&
              pixels[offset + 2] < 200
            )
              ink++
          if (ink < 100)
            throw new Error(`Blank thumbnail: ${language} ${template.name}`)
          const encoded = target.canvas.toBuffer('image/webp', quality)
          const filename = `${language}-${template.name}-${width}.webp`
          await writeFile(new URL(filename, output), encoded)
          files[filename] = {
            width,
            height: target.canvas.height,
            bytes: encoded.length,
            sha256: hash(encoded),
          }
          pdf.canvasFactory.destroy(target)
        }
        await task.destroy()
        task = undefined
        console.log(`Generated ${language} Template ${template.name}`)
      }
    }
    await writeFile(
      new URL('manifest.json', output),
      await format(JSON.stringify({ fingerprint, widths, quality, files }), {
        parser: 'json',
      }),
    )
    console.log(`Generated ${expected.length} builder thumbnail assets`)
  }
} finally {
  await task?.destroy()
  await server.close()
}
