import { app, BrowserWindow } from 'electron'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { cp, mkdir, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'

export const SOLEA_SETUP_FLAG = 'solea-setup.flag'
export const SOLEA_INSTALL_DIR = 'C:\\Program Files\\Solea Pixel'

export type SetupProgress = { pct: number; detail: string }

export function isSoleaSetupProcess(): boolean {
  if (process.argv.includes('--solea-setup') || process.argv.includes('--solea-uninstall')) return true
  try {
    return Boolean(process.resourcesPath) && existsSync(join(process.resourcesPath, SOLEA_SETUP_FLAG))
  } catch {
    return false
  }
}

export function setupFlowFromArgs(): 'install' | 'update' {
  if (process.argv.includes('--updated') || existsSync(join(SOLEA_INSTALL_DIR, 'Solea Pixel.exe'))) {
    return 'update'
  }
  return 'install'
}

function argValue(prefix: string): string | null {
  const hit = process.argv.find((a) => a.startsWith(prefix))
  return hit ? hit.slice(prefix.length) : null
}

export function installDirFromArgs(): string {
  const fromArg = argValue('/D=')
  if (fromArg && fromArg.trim()) return fromArg.trim()
  try {
    const loc = runPowerShell(
      `$k = Get-ChildItem 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall' -ErrorAction SilentlyContinue | Where-Object { $_.GetValue('DisplayName') -eq 'Solea Pixel' } | Select-Object -First 1; if ($k) { $k.GetValue('InstallLocation') }`
    ).trim()
    if (loc && existsSync(loc)) return loc
  } catch {
    /* registre absent : dossier machine par défaut */
  }
  return SOLEA_INSTALL_DIR
}

function isElevated(): boolean {
  if (process.platform !== 'win32') return true
  try {
    execFileSync('fsutil.exe', ['dirty', 'query', 'C:'], { stdio: 'ignore', windowsHide: true })
    return true
  } catch {
    return false
  }
}

function setupExecutable(): string {
  return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath
}

function relaunchElevated(extraArgs: string[]): void {
  const elevate = join(process.resourcesPath, 'elevate.exe')
  if (!existsSync(elevate)) throw new Error('elevate.exe is missing')
  const child = spawn(elevate, [setupExecutable(), ...extraArgs], {
    detached: true,
    stdio: 'ignore',
    windowsHide: false
  })
  child.unref()
}

function runPowerShell(script: string): string {
  return execFileSync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024 }
  )
}

function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

function sourceDir(): string {
  return dirname(process.execPath)
}

function walkFiles(root: string): string[] {
  const out: string[] = []
  const stack = [root]
  while (stack.length) {
    const dir = stack.pop()!
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      const st = statSync(full)
      if (st.isDirectory()) stack.push(full)
      else out.push(full)
    }
  }
  return out
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function readSetupState(): {
  version: string
  previousVersion: string
  installDir: string
  flow: 'install' | 'update'
  requiredBytes: number
  requiredLabel: string
  resume: boolean
  desktop: boolean
  startMenu: boolean
} {
  const src = sourceDir()
  let requiredBytes = 0
  try {
    for (const file of walkFiles(src)) requiredBytes += statSync(file).size
  } catch {
    requiredBytes = 0
  }
  let previousVersion = ''
  try {
    const installedPkg = join(installDirFromArgs(), 'resources', 'app.asar', 'package.json')
    if (existsSync(installedPkg)) {
      const parsed = JSON.parse(readFileSync(installedPkg, 'utf8')) as { version?: string }
      previousVersion = parsed.version?.trim() || ''
    }
  } catch {
    previousVersion = ''
  }
  if (!previousVersion) {
    try {
      previousVersion = runPowerShell(
        `$k = Get-ChildItem 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall' -ErrorAction SilentlyContinue | Where-Object { $_.GetValue('DisplayName') -eq 'Solea Pixel' } | Select-Object -First 1; if ($k) { $k.GetValue('DisplayVersion') }`
      ).trim()
    } catch {
      previousVersion = ''
    }
  }
  return {
    version: app.getVersion(),
    previousVersion,
    installDir: installDirFromArgs(),
    flow: setupFlowFromArgs(),
    requiredBytes,
    requiredLabel: formatMb(requiredBytes),
    resume: process.argv.includes('--resume-install'),
    desktop: !process.argv.includes('--no-desktop'),
    startMenu: !process.argv.includes('--no-start-menu')
  }
}

function stopInstalledLauncher(installDir: string, keepSelfTree: boolean): void {
  const self = process.pid
  runPowerShell(`
$dest = ${psQuote(installDir)}
$self = ${self}
$keep = ${keepSelfTree ? '$true' : '$false'}
$all = @(Get-CimInstance Win32_Process)
$skip = New-Object 'System.Collections.Generic.HashSet[int]'
[void]$skip.Add($self)
if ($keep) {
  $changed = $true
  while ($changed) {
    $changed = $false
    foreach ($p in $all) {
      if ($skip.Contains([int]$p.ParentProcessId) -and -not $skip.Contains([int]$p.ProcessId)) {
        [void]$skip.Add([int]$p.ProcessId)
        $changed = $true
      }
    }
  }
}
$all | Where-Object {
  $_.ExecutablePath -and $_.ExecutablePath.StartsWith($dest, [StringComparison]::OrdinalIgnoreCase) -and -not $skip.Contains([int]$_.ProcessId)
} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
`)
}

function writeShortcuts(installDir: string, desktop: boolean, startMenu: boolean): void {
  const exe = join(installDir, 'Solea Pixel.exe')
  const icon = join(installDir, 'resources', 'app-icon.ico')
  runPowerShell(`
$exe = ${psQuote(exe)}
$dir = ${psQuote(installDir)}
$icon = ${psQuote(icon)}
$shell = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('CommonDesktopDirectory')
$programs = Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'Games'
$deskLnk = Join-Path $desktop 'Solea Pixel.lnk'
$menuLnk = Join-Path $programs 'Solea Pixel.lnk'
if (${desktop ? '$true' : '$false'}) {
  $s = $shell.CreateShortcut($deskLnk)
  $s.TargetPath = $exe
  $s.WorkingDirectory = $dir
  if (Test-Path $icon) { $s.IconLocation = $icon }
  $s.Save()
} elseif (Test-Path $deskLnk) { Remove-Item $deskLnk -Force }
if (${startMenu ? '$true' : '$false'}) {
  New-Item -ItemType Directory -Force -Path $programs | Out-Null
  $s = $shell.CreateShortcut($menuLnk)
  $s.TargetPath = $exe
  $s.WorkingDirectory = $dir
  if (Test-Path $icon) { $s.IconLocation = $icon }
  $s.Save()
} elseif (Test-Path $menuLnk) { Remove-Item $menuLnk -Force }
`)
}

function writeUninstallRegistry(installDir: string, version: string, sizeBytes: number): void {
  const exe = join(installDir, 'Solea Pixel.exe')
  const kb = Math.max(1, Math.round(sizeBytes / 1024))
  runPowerShell(`
$roots = @(
  'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'
)
$found = @()
foreach ($root in $roots) {
  if (-not (Test-Path $root)) { continue }
  $found += Get-ChildItem $root -ErrorAction SilentlyContinue | Where-Object { $_.GetValue('DisplayName') -eq 'Solea Pixel' }
}
if ($found.Count -eq 0) {
  $key = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\SoleaPixel'
  New-Item -Path $key -Force | Out-Null
  $found = @(Get-Item $key)
}
$first = $true
foreach ($item in $found) {
  if (-not $first) { Remove-Item $item.PSPath -Recurse -Force -ErrorAction SilentlyContinue; continue }
  $first = $false
  New-ItemProperty -Path $item.PSPath -Name DisplayName -Value 'Solea Pixel' -PropertyType String -Force | Out-Null
  New-ItemProperty -Path $item.PSPath -Name DisplayVersion -Value ${psQuote(version)} -PropertyType String -Force | Out-Null
  New-ItemProperty -Path $item.PSPath -Name Publisher -Value 'Solea Pixel Studio' -PropertyType String -Force | Out-Null
  New-ItemProperty -Path $item.PSPath -Name InstallLocation -Value ${psQuote(installDir)} -PropertyType String -Force | Out-Null
  New-ItemProperty -Path $item.PSPath -Name DisplayIcon -Value ${psQuote(exe)} -PropertyType String -Force | Out-Null
  New-ItemProperty -Path $item.PSPath -Name UninstallString -Value ${psQuote(`"${exe}" --solea-uninstall`)} -PropertyType String -Force | Out-Null
  New-ItemProperty -Path $item.PSPath -Name EstimatedSize -Value ${kb} -PropertyType DWord -Force | Out-Null
  New-ItemProperty -Path $item.PSPath -Name NoModify -Value 1 -PropertyType DWord -Force | Out-Null
  New-ItemProperty -Path $item.PSPath -Name NoRepair -Value 1 -PropertyType DWord -Force | Out-Null
}
`)
}

export async function runSoleaInstall(
  opts: { desktop: boolean; startMenu: boolean },
  onProgress: (p: SetupProgress) => void
): Promise<{ ok: true } | { ok: false; error: string; elevating?: boolean }> {
  if (process.platform !== 'win32') return { ok: false, error: 'Windows only' }
  if (!isElevated()) {
    const args = [
      '--solea-setup',
      '--resume-install',
      opts.desktop ? '--desktop' : '--no-desktop',
      opts.startMenu ? '--start-menu' : '--no-start-menu'
    ]
    if (process.argv.includes('--updated')) args.push('--updated')
    relaunchElevated(args)
    app.quit()
    return { ok: false, error: 'Elevation requested', elevating: true }
  }

  const src = sourceDir()
  const dest = installDirFromArgs()
  try {
    onProgress({ pct: 1, detail: dest })
    stopInstalledLauncher(dest, false)
    await mkdir(dest, { recursive: true })
    const files = walkFiles(src).filter((file) => !file.endsWith(SOLEA_SETUP_FLAG))
    let done = 0
    let bytes = 0
    for (const file of files) {
      const rel = file.slice(src.length).replace(/^[/\\]/, '')
      const target = join(dest, rel)
      await mkdir(dirname(target), { recursive: true })
      await cp(file, target, { force: true })
      done += 1
      bytes += statSync(file).size
      const pct = Math.min(96, Math.round((done / Math.max(1, files.length)) * 96))
      onProgress({ pct, detail: rel })
    }
    const flag = join(dest, 'resources', SOLEA_SETUP_FLAG)
    if (existsSync(flag)) await rm(flag, { force: true })
    onProgress({ pct: 97, detail: 'Shortcuts' })
    const flow = setupFlowFromArgs()
    if (flow === 'install') writeShortcuts(dest, opts.desktop, opts.startMenu)
    else writeShortcuts(dest, true, true)
    onProgress({ pct: 99, detail: 'Windows' })
    writeUninstallRegistry(dest, app.getVersion(), bytes)
    onProgress({ pct: 100, detail: 'Solea Pixel.exe' })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export function launchInstalledSolea(): void {
  const exe = join(installDirFromArgs(), 'Solea Pixel.exe')
  if (!existsSync(exe)) return
  const child = spawn(exe, process.argv.includes('--updated') ? ['--updated'] : [], {
    detached: true,
    stdio: 'ignore',
    cwd: installDirFromArgs()
  })
  child.unref()
}

export async function runSoleaUninstall(
  keepData: boolean,
  onProgress: (p: SetupProgress) => void
): Promise<{ ok: true } | { ok: false; error: string; elevating?: boolean }> {
  if (!isElevated()) {
    relaunchElevated(['--solea-uninstall', keepData ? '--keep-data' : '--wipe-data', '--resume-uninstall'])
    app.quit()
    return { ok: false, error: 'Elevation requested', elevating: true }
  }
  const dest = installDirFromArgs()
  try {
    onProgress({ pct: 8, detail: 'Solea Pixel.exe' })
    stopInstalledLauncher(dest, true)
    onProgress({ pct: 28, detail: 'Shortcuts' })
    runPowerShell(`
$desktop = Join-Path ([Environment]::GetFolderPath('CommonDesktopDirectory')) 'Solea Pixel.lnk'
$menu = Join-Path (Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'Games') 'Solea Pixel.lnk'
if (Test-Path $desktop) { Remove-Item $desktop -Force }
if (Test-Path $menu) { Remove-Item $menu -Force }
$roots = @(
  'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'
)
foreach ($root in $roots) {
  if (-not (Test-Path $root)) { continue }
  Get-ChildItem $root -ErrorAction SilentlyContinue | Where-Object { $_.GetValue('DisplayName') -eq 'Solea Pixel' } | ForEach-Object { Remove-Item $_.PSPath -Recurse -Force -ErrorAction SilentlyContinue }
}
`)
    onProgress({ pct: 62, detail: dest })
    if (!keepData) {
      const data = join(app.getPath('appData'), '.soleapixel')
      if (existsSync(data)) await rm(data, { recursive: true, force: true })
    }
    onProgress({ pct: 90, detail: 'Program Files' })
    const quoted = dest.replace(/"/g, '')
    spawn('cmd.exe', ['/c', `ping 127.0.0.1 -n 4 >nul & rmdir /s /q "${quoted}"`], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    }).unref()
    onProgress({ pct: 100, detail: 'Done' })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export async function runSilentSetup(): Promise<number> {
  const result = await runSoleaInstall(
    { desktop: !process.argv.includes('--no-desktop'), startMenu: !process.argv.includes('--no-start-menu') },
    () => {}
  )
  if (!result.ok) return result.elevating ? 0 : 1
  if (process.argv.includes('--force-run')) launchInstalledSolea()
  return 0
}

export function sendSetupProgress(win: BrowserWindow | null, payload: SetupProgress): void {
  if (!win || win.isDestroyed()) return
  win.webContents.send('installer:progress', payload)
}

export function uninstallerResumeRequested(): boolean {
  return process.argv.includes('--resume-uninstall')
}

export function uninstallerKeepDataFromArgs(): boolean {
  return !process.argv.includes('--wipe-data')
}