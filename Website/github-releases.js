/**
 * Shared GitHub release picker for the marketing site.
 *
 * Why this exists:
 * - `/repos/.../releases` (list) can omit a freshly published tag for a while
 * - `/repos/.../releases/latest` already returns that tag when marked Latest
 * - Custom API headers force a CORS preflight; keep requests simple for browsers
 */
;(function (global) {
  const OWNER = 'SILWOX'
  const REPO = 'solea-pixel-launcher'
  const API = `https://api.github.com/repos/${OWNER}/${REPO}`

  function normalizeVersion(tag) {
    if (!tag) return ''
    return String(tag).replace(/^v/i, '')
  }

  function parseSemverParts(tag) {
    const v = normalizeVersion(tag)
    const m = v.match(/^(\d+)\.(\d+)(?:\.(\d+))?/)
    if (!m) return null
    return [Number(m[1]), Number(m[2]), Number(m[3] || 0)]
  }

  function compareSemverDesc(tagA, tagB) {
    const a = parseSemverParts(tagA)
    const b = parseSemverParts(tagB)
    if (!a && !b) return 0
    if (!a) return 1
    if (!b) return -1
    for (let i = 0; i < 3; i += 1) {
      if (a[i] !== b[i]) return b[i] - a[i]
    }
    return 0
  }

  function pickWindowsSetupAsset(assets) {
    if (!assets?.length) return null
    const setup = assets.find(
      (a) =>
        /\.exe$/i.test(a.name) &&
        (/setup/i.test(a.name) || /Solea-Pixel-Setup/i.test(a.name)),
    )
    if (setup) return setup
    return (
      assets.find(
        (a) =>
          /\.exe$/i.test(a.name) &&
          !/\.blockmap$/i.test(a.name) &&
          !/portable/i.test(a.name) &&
          !/^Solea\.Pixel\./i.test(a.name),
      ) ||
      assets.find(
        (a) => /\.exe$/i.test(a.name) && !/\.blockmap$/i.test(a.name),
      ) ||
      null
    )
  }

  function pickMacDmgAsset(assets) {
    if (!assets?.length) return null
    const dmgs = assets.filter((a) => /\.dmg$/i.test(a.name) && !/\.blockmap$/i.test(a.name))
    if (!dmgs.length) return null
    return (
      dmgs.find((a) => /arm64/i.test(a.name)) ||
      dmgs.find((a) => /(\bx64\b|intel|amd64)/i.test(a.name)) ||
      dmgs.find((a) => /solea|pixel/i.test(a.name)) ||
      dmgs[0]
    )
  }

  async function fetchJson(url) {
    const res = await fetch(url, {
      // No custom headers → simple CORS request (avoids brittle preflights).
      cache: 'no-store',
    })
    if (!res.ok) return null
    try {
      return await res.json()
    } catch {
      return null
    }
  }

  /**
   * @param {{ fallbackVersion?: string }} [opts]
   * @returns {Promise<object[]>} releases sorted by semver desc
   */
  async function fetchReleaseCandidates(opts = {}) {
    const bust = `t=${Date.now()}`
    const fallbackVersion = normalizeVersion(opts.fallbackVersion || '')
    const tagPath = fallbackVersion
      ? `${API}/releases/tags/v${fallbackVersion}?${bust}`
      : null

    const tasks = [
      fetchJson(`${API}/releases?per_page=30&${bust}`),
      fetchJson(`${API}/releases/latest?${bust}`),
    ]
    if (tagPath) tasks.push(fetchJson(tagPath))

    const results = await Promise.all(tasks)
    const byTag = new Map()

    for (const payload of results) {
      if (!payload) continue
      if (Array.isArray(payload)) {
        for (const r of payload) {
          if (r?.tag_name) byTag.set(r.tag_name, r)
        }
      } else if (payload.tag_name) {
        byTag.set(payload.tag_name, payload)
      }
    }

    return [...byTag.values()]
      .filter((r) => r && !r.draft && !r.prerelease)
      .sort((a, b) => compareSemverDesc(a.tag_name, b.tag_name))
  }

  /**
   * Pick Windows + mac download targets from merged release candidates.
   * @param {{ fallbackVersion?: string }} [opts]
   */
  async function resolveDownloads(opts = {}) {
    const releases = await fetchReleaseCandidates(opts)
    let winAsset = null
    let winTag = ''
    let macAsset = null
    let macTag = ''

    for (const r of releases) {
      if (!winAsset) {
        const a = pickWindowsSetupAsset(r.assets)
        if (a?.browser_download_url) {
          winAsset = a
          winTag = r.tag_name
        }
      }
      if (!macAsset) {
        const a = pickMacDmgAsset(r.assets)
        if (a?.browser_download_url) {
          macAsset = a
          macTag = r.tag_name
        }
      }
      if (winAsset && macAsset) break
    }

    return {
      releases,
      winAsset,
      winTag,
      winVersion: normalizeVersion(winTag),
      macAsset,
      macTag,
      macVersion: normalizeVersion(macTag),
    }
  }

  global.SoleaGithubReleases = {
    normalizeVersion,
    compareSemverDesc,
    pickWindowsSetupAsset,
    pickMacDmgAsset,
    fetchReleaseCandidates,
    resolveDownloads,
  }
})(typeof window !== 'undefined' ? window : globalThis)
