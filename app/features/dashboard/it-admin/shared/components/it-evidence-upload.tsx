import { useTranslation } from 'react-i18next'
import { ItField, itButtonClass, itInputClass } from './it-form'
import type { useItEvidenceUpload } from '../hooks/use-it-evidence-upload'

export function ItEvidenceUpload({
  upload,
  disabled,
  required = false
}: {
  upload: ReturnType<typeof useItEvidenceUpload>
  disabled?: boolean
  required?: boolean
}) {
  const { t } = useTranslation('itEvidence')
  return (
    <section className='min-w-0 space-y-3'>
      <ItField
        label={t('title')}
        required={required}
        hint={t(upload.purpose === 'PURCHASE_DOCUMENT' ? 'purchaseHint' : 'hint', { maxFiles: upload.maxFiles })}
        error={
          upload.validation ? t(upload.errorKey, { maxFiles: upload.maxFiles, maxSizeMb: upload.maxSizeMb }) : undefined
        }
      >
        <input
          type='file'
          aria-required={required || undefined}
          multiple
          accept={
            upload.purpose === 'PURCHASE_DOCUMENT'
              ? 'image/png,image/jpeg,application/pdf'
              : 'image/png,image/jpeg,image/webp,application/pdf'
          }
          className={itInputClass}
          disabled={disabled || upload.pending || upload.files.length >= upload.maxFiles}
          aria-busy={upload.pending}
          onChange={(event) => {
            upload.select(Array.from(event.target.files ?? []))
            event.target.value = ''
          }}
        />
      </ItField>
      {upload.validation && (
        <button type='button' className={itButtonClass} onClick={upload.clearValidation}>
          {t('clearSelection')}
        </button>
      )}
      <ul className='space-y-2'>
        {upload.files.map((file) => (
          <li key={file.key} className='flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm'>
            <span className='min-w-0 break-all'>
              {file.name} · {t(`states.${file.stage}`)}
            </span>
            <button
              type='button'
              className={itButtonClass}
              disabled={disabled || upload.pending}
              onClick={() => upload.remove(file.key)}
            >
              {t('remove', { name: file.name })}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
