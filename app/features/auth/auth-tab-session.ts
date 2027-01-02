const ownershipKey = 'saas-sentry.session-owner'
let releaseOwnership: (() => void) | undefined
let ownershipVersion = 0

export function clearTabOwnership() {
  ownershipVersion += 1
  releaseOwnership?.()
  releaseOwnership = undefined
  try {
    sessionStorage.removeItem(ownershipKey)
  } catch {
    // A browser that blocks storage keeps the session in memory.
  }
}

/** A duplicated tab can inherit sessionStorage. Only its owner may use the rotating refresh token. */
export async function claimTabOwnership(): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.locks) return true
  if (releaseOwnership) return true
  let owner: string
  try {
    owner = sessionStorage.getItem(ownershipKey) ?? crypto.randomUUID()
    sessionStorage.setItem(ownershipKey, owner)
  } catch {
    return true
  }

  const version = ownershipVersion
  return new Promise<boolean>((resolve) => {
    void navigator.locks
      .request(`saas-sentry.session.${owner}`, { ifAvailable: true }, (lock) => {
        if (!lock || version !== ownershipVersion) {
          resolve(false)
          return
        }
        return new Promise<void>((release) => {
          releaseOwnership = release
          resolve(true)
        })
      })
      .catch(() => resolve(false))
  })
}
