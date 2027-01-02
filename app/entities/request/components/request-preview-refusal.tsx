import { useTranslation } from 'react-i18next'
import type { PreviewResponseDtoDataPreview } from '~/shared/api/generated/model/access-requests/previewResponseDtoDataPreview'
import { REQUEST_LIMIT_EXEMPTION } from '../enums/request-limit-exemption'

export function RequestPreviewRefusal({ preview }: { preview: PreviewResponseDtoDataPreview }) {
  const { t } = useTranslation('requestFlow')
  if (preview.canSubmit) return null
  const reason = preview.blockedBy?.reason
  const refusal = preview.limits.refusal
  const alreadyHeld = preview.existingAccess && preview.limitExemption !== REQUEST_LIMIT_EXEMPTION.ROLE_ENDED
  const message = reason
    ? t(`blockedParty.${reason}`, { defaultValue: t('previewUnavailable') })
    : refusal
      ? t(refusal, { defaultValue: t('previewUnavailable') })
      : alreadyHeld
        ? t('existingAccess')
        : preview.termRefusal
          ? t(`termRefusal.${preview.termRefusal}`, { defaultValue: t('previewUnavailable') })
          : t('previewUnavailable')
  return (
    <p role='status' className='text-sm text-warning-ink'>
      {message}
    </p>
  )
}
