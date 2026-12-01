import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import axios from 'axios'
import { documentCreate } from '~/shared/api/generated/operations/documents/document-create'
import { documentComplete } from '~/shared/api/generated/operations/documents/document-complete'
import { documentGet } from '~/shared/api/generated/operations/documents/document-get'
import type { EvidencePurpose } from '../enums/evidence-stage'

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

export function useProvisioningEvidenceUpload(purpose: EvidencePurpose) {
  const [files, setFiles] = useState<EvidenceUploadFile[]>([])
  const [validation, setValidation] = useState(false)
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
        } catch {
          update(key, { stage: 'error' })
        }
      }
    },
    onSettled: () => {
      lock.current = false
    }
  })
  const select = (selection: File[]) => {
    if (lock.current || !selection.length) return
    const invalid =
      files.length + selection.length > 3 ||
      selection.some(
        (file) =>
          !types[file.type]?.test(file.name) ||
          !file.size ||
          file.size > 10 * 1024 * 1024 ||
          !file.name.trim() ||
          file.name.length > 200 ||
          /[/\\]/.test(file.name) ||
          Array.from(file.name).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
      )
    setValidation(invalid)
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
    files,
    select,
    validation,
    pending: upload.isPending,
    ready: !upload.isPending && !validation && files.every((file) => file.stage === 'ready'),
    ids: [...new Set(files.filter((file) => file.stage === 'ready' && file.id).map((file) => file.id!))],
    remove: (key: number) => {
      if (!lock.current) {
        setFiles((previous) => previous.filter((file) => file.key !== key))
        setValidation(false)
      }
    },
    clearValidation: () => setValidation(false)
  }
}
