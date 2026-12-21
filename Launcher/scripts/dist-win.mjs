/**
 * Windows release:
 * - portable launcher
 * - custom Solea setup (portable electron + setup flag), published as Solea-Pixel-Setup-*.exe
 * latest.yml points at that setup so the in-app updater opens the custom UI.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const version = pkg.version

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: true })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

function sha512Base64(file) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha512')
    const stream = createReadStream(file)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('error', reject)
    stream.on('end', () => resolve(hash.digest('base64')))
  })
}

run('npx', [
  'electron-builder',
  '--win',
  'portable',
  '--x64',
  '--config.directories.output=release-26.6.2b',
  '--config.win.target=portable'
])

const buildDir = join(root, 'build')
mkdirSync(buildDir, { recursive: true })
writeFileSync(join(buildDir, 'solea-setup.flag'), 'solea-setup\n')

const setupConfig = structuredClone(pkg.build)
setupConfig.directories = { ...(setupConfig.directories || {}), output: 'release-setup-26.6.2b' }
setupConfig.extraResources = [
  ...(setupConfig.extraResources || []),
  { from: 'build/solea-setup.flag', to: 'solea-setup.flag' }
]
setupConfig.win = {
  ...(setupConfig.win || {}),
  target: [{ target: 'portable', arch: ['x64'] }]
}
setupConfig.portable = {
  ...(setupConfig.portable || {}),
  artifactName: 'Solea-Pixel-Setup-${version}.${ext}'
}
const setupConfigPath = join(buildDir, 'electron-builder.setup.json')
writeFileSync(setupConfigPath, JSON.stringify(setupConfig, null, 2))
run('npx', ['electron-builder', '--win', 'portable', '--x64', '--config', setupConfigPath])

const releaseDir = join(root, 'release-26.6.2b')
mkdirSync(releaseDir, { recursive: true })
const setupName = `Solea-Pixel-Setup-${version}.exe`
const setupSrc = join(root, 'release-setup-26.6.2b', setupName)
if (!existsSync(setupSrc)) {
  console.error('Missing setup artifact', setupSrc)
  process.exit(1)
}
copyFileSync(setupSrc, join(releaseDir, setupName))

const appBuilder = join(root, 'node_modules', 'app-builder-bin', 'win', 'x64', 'app-builder.exe')
const blockmap = join(releaseDir, `${setupName}.blockmap`)
if (existsSync(appBuilder)) {
  run(appBuilder, ['blockmap', '--input', join(releaseDir, setupName), '--output', blockmap])
}

const setupPath = join(releaseDir, setupName)
const sha512 = await sha512Base64(setupPath)
const size = statSync(setupPath).size
const yml = [
  `version: ${version}`,
  'files:',
  `  - url: ${setupName}`,
  `    sha512: ${sha512}`,
  `    size: ${size}`,
  `path: ${setupName}`,
  `sha512: ${sha512}`,
  `releaseDate: '${new Date().toISOString()}'`,
  ''
].join('\n')
writeFileSync(join(releaseDir, 'latest.yml'), yml)
console.log('Setup ready', setupPath)
