import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import axios from 'axios'
import { documentCreate } from '~/shared/api/generated/operations/documents/document-create'
import { documentComplete } from '~/shared/api/generated/operations/documents/document-complete'
import { documentGet } from '~/shared/api/generated/operations/documents/document-get'
import type { CreateDocumentBodyDtoPurpose } from '~/shared/api/generated/model/documents/createDocumentBodyDtoPurpose'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
export type EvidencePurpose = Extract<CreateDocumentBodyDtoPurpose, `${string}_EVIDENCE`> | 'PURCHASE_DOCUMENT'
const evidenceProblems = [
  'TOO_MANY',
  'DUPLICATE',
  'NOT_FOUND',
  'PURPOSE_MISMATCH',
  'ALREADY_ATTACHED',
  'NOT_READY_TO_ATTACH',
  'NOT_APPLICABLE'
] as const
type EvidenceProblem = (typeof evidenceProblems)[number]
type EvidenceErrorKey = 'invalid' | 'required' | 'rejected' | 'tooLarge' | `problems.${EvidenceProblem}`

export type EvidenceUploadFile = { key: number; name: string; id?: string; stage: 'uploading' | 'ready' | 'error' }
const types: Record<string, RegExp> = {
  'application/pdf': /\.pdf$/i,
  'image/png': /\.png$/i,
  'image/jpeg': /\.jpe?g$/i,
  'image/webp': /\.webp$/i
}
const code = (error: unknown) => (axios.isAxiosError(error) ? error.response?.data?.error?.code : undefined)
function pause(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer)
      reject(new Error('UPLOAD_CANCELLED'))
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, 2000)
    signal.addEventListener('abort', abort, { once: true })
  })
}

export function useItEvidenceUpload(purpose: EvidencePurpose, maximumFiles?: number) {
  const maxFiles = purpose === 'PURCHASE_DOCUMENT' ? Math.max(0, Math.min(maximumFiles ?? 20, 20)) : 3
  const { t } = useTranslation('itEvidence')
  const [files, setFiles] = useState<EvidenceUploadFile[]>([])
  const [validation, setValidation] = useState(false)
  const [needsRecovery, setNeedsRecovery] = useState(false)
  const [notApplicable, setNotApplicable] = useState(false)
  const [maxBytes, setMaxBytes] = useState<number>()
  const [errorKey, setErrorKey] = useState<EvidenceErrorKey>('invalid')
  const lock = useRef(false)
  const sequence = useRef(0)
  const alive = useRef(true)
  const controller = useRef<AbortController | undefined>(undefined)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      controller.current?.abort()
    }
  }, [])
  const update = (key: number, patch: Partial<EvidenceUploadFile>) => {
    if (alive.current) setFiles((previous) => previous.map((item) => (item.key === key ? { ...item, ...patch } : item)))
  }
  const upload = useMutation({
    retry: false,
    mutationFn: async (selection: { file: File; key: number }[]) => {
      controller.current = new AbortController()
      const signal = controller.current.signal
      for (const { file, key } of selection) {
        if (signal.aborted) break
        try {
          const created = await documentCreate(
            { fileName: file.name.trim(), contentType: file.type, sizeBytes: file.size, purpose },
            undefined,
            signal
          )
          if (!created.data) throw new Error('UPLOAD_RESPONSE_EMPTY')
          const { document, upload: target } = created.data
          update(key, { id: document.id })
          const url = new URL(target.url)
          if (!['https:', 'http:'].includes(url.protocol) || Date.parse(target.expiresAt) <= Date.now())
            throw new Error('UPLOAD_LINK_EXPIRED')
          const headers = Object.fromEntries(
            Object.entries(target.headers).filter(
              ([name]) => !['authorization', 'cookie', 'content-length'].includes(name.toLowerCase())
            )
          )
          const response = await fetch(url.href, {
            method: 'PUT',
            headers,
            body: file,
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
            signal
          })
          if (!response.ok) throw new Error('UPLOAD_STORAGE_FAILED')
          for (let attempt = 0; ; attempt++) {
            try {
              const completed = await documentComplete(document.id, undefined, signal)
              if (completed.data?.document.status !== 'PENDING_ATTACH') throw new Error('UPLOAD_NOT_READY')
              break
            } catch (error) {
              if (code(error) === 'DOCUMENT.NOT_AWAITING_UPLOAD') {
                const current = await documentGet(document.id, undefined, signal)
                if (current.data?.document.status === 'PENDING_ATTACH') break
              }
              if (code(error) !== 'DOCUMENT.UPLOAD_PENDING' || attempt >= 2) throw error
              await pause(signal)
            }
          }
          update(key, { stage: 'ready' })
        } catch (error) {
          update(key, { stage: 'error' })
          if (alive.current && code(error) === 'DOCUMENT.TOO_LARGE') {
            const maximum = axios.isAxiosError(error) ? Number(error.response?.data?.error?.details?.maxBytes) : NaN
            if (Number.isFinite(maximum) && maximum > 0) setMaxBytes(maximum)
            setValidation(true)
            setErrorKey('tooLarge')
          }
          if (!signal.aborted) toast.error(t('uploadFailed'), { id: 'it-evidence-upload' })
        }
      }
    },
    onSettled: () => {
      lock.current = false
    }
  })
  const recovery = useMutation({
    retry: false,
    mutationFn: async ({ selected, problem }: { selected: EvidenceUploadFile[]; problem?: EvidenceProblem }) => {
      controller.current = new AbortController()
      const signal = controller.current.signal
      let rejected = false
      let uncertain = false
      for (const file of selected) {
        if (!file.id || file.stage !== 'ready') continue
        try {
          // The business error does not identify the first invalid file. Inspect each
          // pending document so one stale proof does not discard the others.
          let current
          try {
            current = (await documentGet(file.id, undefined, signal)).data?.document
          } catch (error) {
            if (problem !== 'NOT_READY_TO_ATTACH' || !axios.isAxiosError(error) || error.response?.status !== 404)
              throw error
            // documentGet also hides AWAITING_UPLOAD. Complete is safe to retry;
            // attached, expired or quarantined files cannot become pending here.
            for (let attempt = 0; ; attempt++) {
              try {
                current = (await documentComplete(file.id, undefined, signal)).data?.document
                break
              } catch (completionError) {
                if (code(completionError) === 'DOCUMENT.NOT_AWAITING_UPLOAD') {
                  current = (await documentGet(file.id, undefined, signal)).data?.document
                  break
                }
                if (code(completionError) !== 'DOCUMENT.UPLOAD_PENDING' || attempt >= 2) throw completionError
                await pause(signal)
              }
            }
          }
          if (current?.status !== 'PENDING_ATTACH' || current.purpose !== purpose) throw new Error('EVIDENCE_NOT_READY')
        } catch (error) {
          if (
            (error instanceof Error && error.message === 'EVIDENCE_NOT_READY') ||
            (axios.isAxiosError(error) && error.response?.status === 404) ||
            ['DOCUMENT.UPLOAD_EXPIRED', 'DOCUMENT.UPLOAD_MISMATCH'].includes(code(error) ?? '')
          ) {
            rejected = true
            update(file.key, { stage: 'error' })
          } else uncertain = true
        }
      }
      if (alive.current) {
        setNeedsRecovery(uncertain)
        setValidation(rejected || uncertain || problem === 'NOT_APPLICABLE')
      }
    },
    onSettled: () => {
      lock.current = false
    }
  })
  const select = (selection: File[]) => {
    if (lock.current || needsRecovery || notApplicable || !selection.length) return
    const invalid =
      files.length + selection.length > maxFiles ||
      selection.some(
        (file) =>
          !types[file.type]?.test(file.name) ||
          (purpose === 'PURCHASE_DOCUMENT' && file.type === 'image/webp') ||
          !file.size ||
          (maxBytes !== undefined && file.size > maxBytes) ||
          !file.name.trim() ||
          file.name.length > 200 ||
          /[/\\]/.test(file.name) ||
          Array.from(file.name).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
      )
    setValidation(invalid)
    setErrorKey(maxBytes !== undefined && selection.some((file) => file.size > maxBytes) ? 'tooLarge' : 'invalid')
    if (invalid) return
    const batch = selection.map((file) => ({ file, key: sequence.current++ }))
    lock.current = true
    setFiles((previous) => [
      ...previous,
      ...batch.map(({ file, key }) => ({ key, name: file.name, stage: 'uploading' as const }))
    ])
    upload.mutate(batch)
  }
  return {
    purpose,
    maxFiles,
    maxSizeMb: maxBytes === undefined ? undefined : maxBytes / (1024 * 1024),
    files,
    select,
    validation,
    errorKey,
    pending: upload.isPending || recovery.isPending,
    ready:
      files.length > 0 &&
      !upload.isPending &&
      !recovery.isPending &&
      !validation &&
      !needsRecovery &&
      !notApplicable &&
      files.every((file) => file.stage === 'ready'),
    ids: [...new Set(files.filter((file) => file.stage === 'ready' && file.id).map((file) => file.id!))],
    remove: (key: number) => {
      if (!lock.current) {
        const remaining = files.filter((file) => file.key !== key)
        setFiles(remaining)
        if (!remaining.length) setNeedsRecovery(false)
        setValidation(notApplicable || (needsRecovery && remaining.length > 0))
      }
    },
    reject: (error: unknown) => {
      const failure = code(error) ?? ''
      if (
        failure.includes('EVIDENCE_FILE') ||
        failure === 'OUT_OF_PROCESS_CASE.DOCUMENT_INVALID' ||
        failure === 'ROLE_RIGHT.EVIDENCE_INVALID'
      ) {
        setValidation(true)
        const details = axios.isAxiosError(error) ? error.response?.data?.error?.details : undefined
        const problem =
          failure === 'OUT_OF_PROCESS_CASE.DOCUMENT_INVALID' || failure === 'ROLE_RIGHT.EVIDENCE_INVALID'
            ? details?.reason
            : details?.problem
        const knownProblem = evidenceProblems.find((value) => value === problem)
        if (knownProblem === 'NOT_APPLICABLE') setNotApplicable(true)
        setErrorKey(failure.endsWith('REQUIRED') ? 'required' : knownProblem ? `problems.${knownProblem}` : 'rejected')
        if (!failure.endsWith('REQUIRED') && !lock.current) {
          lock.current = true
          recovery.mutate({ selected: files, problem: knownProblem })
        }
      }
    },
    clearValidation: () => {
      if (lock.current || notApplicable) return
      if (needsRecovery) {
        lock.current = true
        recovery.mutate({ selected: files, problem: recovery.variables?.problem })
      } else setValidation(false)
    }
  }
}
