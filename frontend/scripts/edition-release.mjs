import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rm, writeFile, copyFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { SourceMap } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontend = fileURLToPath(new URL('..', import.meta.url))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

function releaseKey(key) {
  if (!key || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(key)) throw new Error('填写有效批号')
  return key
}

function own(output, operand) {
  const full = resolve(output, operand)
  const path = relative(output, full)
  if (!path || path === '..' || path.startsWith('../') || isAbsolute(path)) throw new Error('产物路径超出目录')
  return full
}

async function* list(directory, prefix = '') {
  for (const entry of await readdir(join(directory, prefix), { withFileTypes: true })) {
    const path = join(prefix, entry.name)
    if (entry.isFile()) yield path
    else if (entry.isDirectory()) yield* list(directory, path)
    else throw new Error('构建产物必须是普通目录或文件')
  }
}

async function writeJSON(path, data) {
  await writeFile(path, JSON.stringify(data, null, 2) + '\n')
}

async function assemble(output, key) {
  await mkdir(output, { recursive: true })
  const temporary = await import('node:fs/promises').then(fs => fs.mkdtemp(join(output, '.draft-')))
  const raw = join(temporary, 'build')
  const publicRoot = join(temporary, 'public')
  const diagnostics = join(temporary, 'diagnostics')
  try {
    const build = spawnSync(process.execPath, [join(frontend, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', raw, '--sourcemap', 'hidden'], {
      cwd: frontend, stdio: 'inherit', env: process.env,
    })
    if (build.status !== 0) throw new Error('刊发制作未完成')
    await mkdir(publicRoot)
    await mkdir(diagnostics)
    const assets = []
    const maps = []
    for await (const path of list(raw)) {
      const target = path.endsWith('.map') ? join(diagnostics, path) : join(publicRoot, path)
      await mkdir(dirname(target), { recursive: true })
      await copyFile(join(raw, path), target)
      if (path.endsWith('.map')) maps.push({ asset: path.slice(0, -4), map: path })
      else assets.push({ path, sha256: digest(await readFile(target)) })
    }
    await rm(raw, { recursive: true })
    const receipt = { key, entries: assets.filter(item => item.path.endsWith('.html')).map(item => item.path), assets }
    await writeJSON(join(publicRoot, 'edition.json'), receipt)
    await writeJSON(join(diagnostics, 'catalog.json'), { key, maps })
    await rename(temporary, own(output, key))
    await writeJSON(join(output, 'active.json'), { key })
    return { edition: key, pages: receipt.entries, publicFiles: assets.length + 1, diagnosticMaps: maps.length }
  } catch (error) {
    await rm(temporary, { recursive: true, force: true })
    throw error
  }
}

async function inspect(output, key) {
  const root = own(output, key)
  const pub = join(root, 'public')
  const receipt = JSON.parse(await readFile(join(pub, 'edition.json'), 'utf8'))
  const diagnostics = join(root, 'diagnostics')
  const catalog = JSON.parse(await readFile(join(diagnostics, 'catalog.json'), 'utf8'))
  const publicFiles = []
  for await (const path of list(pub)) publicFiles.push(path)
  return { edition: key, entries: receipt.entries, publicMaps: publicFiles.filter(path => path.endsWith('.map')).length, diagnosticMaps: catalog.maps.length }
}

async function locate(output, asset, line, column) {
  if (!asset || !Number.isInteger(line) || !Number.isInteger(column) || line < 1 || column < 1) throw new Error('填写产物名和行列')
  const { key } = JSON.parse(await readFile(join(output, 'active.json'), 'utf8'))
  const diagnostics = join(own(output, releaseKey(key)), 'diagnostics')
  const { maps } = JSON.parse(await readFile(join(diagnostics, 'catalog.json'), 'utf8'))
  const candidate = maps.find(map => basename(map.asset) === asset)
  if (!candidate) return { edition: key, asset, status: '该批未找到定位资料' }
  const parsed = JSON.parse(await readFile(own(diagnostics, candidate.map), 'utf8'))
  const entry = new SourceMap(parsed).findEntry(line - 1, column - 1)
  if (!entry.originalSource) return { edition: key, asset, status: '无对应源码位置' }
  return { edition: key, asset, source: entry.originalSource, line: entry.originalLine + 1, column: entry.originalColumn + 1 }
}

const [operation, directory, operand, line, column] = process.argv.slice(2)
const output = resolve(directory ?? join(tmpdir(), 'techbulletin-editions'))
try {
  let result
  if (operation === 'assemble') result = await assemble(output, releaseKey(operand))
  else if (operation === 'inspect') result = await inspect(output, releaseKey(operand))
  else if (operation === 'locate') result = await locate(output, operand, Number(line), Number(column))
  else throw new Error('用法：edition-release.mjs assemble|inspect|locate <档案目录> <批号或产物名> [行 列]')
  console.log(JSON.stringify(result))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
