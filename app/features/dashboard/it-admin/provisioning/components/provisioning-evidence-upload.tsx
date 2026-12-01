import { useTranslation } from 'react-i18next'
import { ItField, itButtonClass, itInputClass } from '../../shared/components/it-form'
import type { useProvisioningEvidenceUpload } from '../hooks/use-provisioning-evidence-upload'

export function ProvisioningEvidenceUpload({
  upload,
  disabled
}: {
  upload: ReturnType<typeof useProvisioningEvidenceUpload>
  disabled: boolean
}) {
  const { t } = useTranslation('itProvisioning')
  return (
    <section className='min-w-0 space-y-3'>
      <ItField
        label={t('evidenceFiles.title')}
        hint={t('evidenceFiles.hint')}
        error={upload.validation ? t('evidenceFiles.invalid') : undefined}
      >
        <input
          type='file'
          multiple
          accept='image/png,image/jpeg,image/webp,application/pdf'
          className={itInputClass}
          disabled={disabled || upload.pending || upload.files.length >= 3}
          aria-busy={upload.pending}
          onChange={(event) => {
            upload.select(Array.from(event.target.files ?? []))
            event.target.value = ''
          }}
        />
      </ItField>
      {upload.validation && (
        <button type='button' className={itButtonClass} onClick={upload.clearValidation}>
          {t('evidenceFiles.clearSelection')}
        </button>
      )}
      <ul className='space-y-2'>
        {upload.files.map((file) => (
          <li key={file.key} className='flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm'>
            <span className='min-w-0 break-all'>
              {file.name} · {t(`evidenceFiles.states.${file.stage}`)}
            </span>
            <button
              type='button'
              className={itButtonClass}
              disabled={disabled || upload.pending}
              onClick={() => upload.remove(file.key)}
            >
              {t('evidenceFiles.remove', { name: file.name })}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
