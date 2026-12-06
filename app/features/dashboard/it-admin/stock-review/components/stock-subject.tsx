import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import type { StockReviewListResponseDtoDataItemsItemSubject } from '~/shared/api/generated/model/stock-reviews'
import { ItDetailDialog } from '../../shared/components/it-detail-dialog'
import { LicenseLotDetail } from '../../shared/components/license-lot-detail'
import { StockSubjectKind } from '../enums/stock-subject-kind'

export function StockSubject({ subject }: { subject: StockReviewListResponseDtoDataItemsItemSubject }) {
  const { t: translate } = useTranslation('itStock')
  const location = useLocation()
  const [lotOpen, setLotOpen] = useState(false)
  const name = subject.applicationName ?? subject.planName ?? translate('unknownSubject')
  const linkClass = 'min-h-11 text-left font-semibold text-primary-ink hover:underline underline-offset-2'
  return (
    <div className='[overflow-wrap:anywhere]'>
      {subject.kind === StockSubjectKind.SUBSCRIPTION && subject.applicationName ? (
        <Link
          className={`${linkClass} inline-flex items-center`}
          to={{
            search: `?${new URLSearchParams({
              tab: 'workspaces',
              subscriptionId: subject.id,
              returnTo: location.search
            })}`
          }}
        >
          {name}
        </Link>
      ) : subject.kind === StockSubjectKind.LICENSE_LOT && subject.applicationName ? (
        <button type='button' className={linkClass} onClick={() => setLotOpen(true)}>
          {name}
        </button>
      ) : (
        <p className='font-semibold'>{name}</p>
      )}
      <p className='text-xs text-muted-foreground'>
        {subject.planName && subject.planName !== name ? `${subject.planName} · ` : ''}
        {translate(`kinds.${subject.kind}`, { defaultValue: translate('unknown') })}
      </p>
      {lotOpen && (
        <ItDetailDialog title={name} onClose={() => setLotOpen(false)}>
          <LicenseLotDetail id={subject.id} />
        </ItDetailDialog>
      )}
    </div>
  )
}
