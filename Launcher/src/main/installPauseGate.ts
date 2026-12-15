/** Gate pause/reprise pour installs Modrinth (entre fichiers). */

let paused = false
const waiters: Array<() => void> = []

export function isInstallPaused(): boolean {
  return paused
}

export function setInstallPaused(next: boolean): void {
  paused = Boolean(next)
  if (!paused) {
    const pending = waiters.splice(0, waiters.length)
    for (const resolve of pending) resolve()
  }
}

/** Bloque tant que la pause est active (appelé entre fichiers / workers). */
export async function waitWhileInstallPaused(): Promise<void> {
  while (paused) {
    await new Promise<void>((resolve) => {
      waiters.push(resolve)
    })
  }
}
