import axios from 'axios'

const policyErrors = {
  'POLICY.VERSION_CHANGED': 'errors.versionChanged',
  'POLICY.CHECKLIST_INCOMPLETE': 'errors.incomplete',
  'POLICY.CHECKLIST_HAS_NO': 'errors.hasNo',
  'POLICY.NOT_IN_FORCE': 'errors.notInForce'
} as const

export function policyErrorCode(error: unknown): string | undefined {
  if (!axios.isAxiosError(error)) return undefined
  let body: unknown = error.response?.data
  if (typeof body === 'string' && body.length <= 64 * 1024) {
    try {
      body = JSON.parse(body) as unknown
    } catch {
      return undefined
    }
  }
  if (!body || typeof body !== 'object' || !('error' in body)) return undefined
  const failure = body.error
  return failure && typeof failure === 'object' && 'code' in failure && typeof failure.code === 'string'
    ? failure.code
    : undefined
}

/** Download errors use the requested binary response type even when BE sends a JSON envelope. */
export async function readPolicyDocumentError(error: unknown): Promise<void> {
  if (!axios.isAxiosError(error) || !error.response) return
  const body: unknown = error.response.data
  if (!(body instanceof Blob) || body.size > 64 * 1024) return
  const text = await new Promise<string | undefined>((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined)
    // An unreadable body keeps the original error and uses the translated fallback.
    reader.onerror = () => resolve(undefined)
    reader.onabort = () => resolve(undefined)
    reader.readAsText(body)
  })
  if (text !== undefined) error.response.data = text
}

/** i18n key (namespace `policy`) for a checklist error of a decision route, if it is one. */
export function policyErrorKey(error: unknown) {
  const code = policyErrorCode(error)
  return code && Object.hasOwn(policyErrors, code) ? policyErrors[code as keyof typeof policyErrors] : undefined
}

/** The policy was republished while the person answered: the questions must be loaded and answered again. */
export function isPolicyVersionChanged(error: unknown) {
  return policyErrorCode(error) === 'POLICY.VERSION_CHANGED'
}
