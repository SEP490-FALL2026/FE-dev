import { useTranslation } from 'react-i18next'
import type { MyDeviceUsagePageResponseDtoDataItemsItem } from '~/shared/api/generated/model/ai-usage/myDeviceUsagePageResponseDtoDataItemsItem'
import { useWorkspaceFormat } from '~/shared/hooks/use-workspace-format'
import { UsageCoverage } from '../enums/usage-coverage'
import { UsageAccountGroup } from '../enums/usage-account-group'
import { DeviceButton, DeviceValue } from './device-privacy-ui'

export function DeviceUsageAccounts({
  item,
  onBack
}: {
  item: MyDeviceUsagePageResponseDtoDataItemsItem
  onBack: () => void
}) {
  const { t: translate } = useTranslation('devicePrivacy')
  const { formatDate, formatNumber } = useWorkspaceFormat()
  return (
    <section className='min-w-0 space-y-4 text-sm' aria-label={translate('accounts')}>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h3 className='font-semibold'>
          <DeviceValue value={item.tool} /> · <span className='font-mono tabular-nums'>{formatDate(item.date)}</span>
        </h3>
        <DeviceButton onClick={onBack}>{translate('backToUsage')}</DeviceButton>
      </div>
      {item.coverage === UsageCoverage.PARTIAL && (
        <p className='text-sm text-muted-foreground'>{translate('partialHint')}</p>
      )}
      <dl className='grid gap-3 rounded-lg bg-surface-subtle p-4 sm:grid-cols-3'>
        {(['responses', 'totalTokens', 'unattributedResponses'] as const).map((field) => (
          <div key={field} className='flex min-w-0 flex-wrap justify-between gap-2 sm:block sm:text-right'>
            <dt className='text-muted-foreground'>{translate(field === 'totalTokens' ? 'tokens' : field)}</dt>
            <dd className='ml-auto text-right font-mono font-medium tabular-nums'>
              {Number.isSafeInteger(item[field]) ? formatNumber(item[field]) : translate('noData')}
            </dd>
          </div>
        ))}
      </dl>
      <div className='space-y-1 text-sm leading-relaxed text-muted-foreground'>
        <p>{translate('accountCountHint')}</p>
        {item.accounts?.some((account) => account.group === UsageAccountGroup.COLLEAGUE) && (
          <p>{translate('colleagueUsage')}</p>
        )}
        {item.accounts?.some((account) => account.group === UsageAccountGroup.OTHER) && (
          <p>{translate('externalUsage')}</p>
        )}
      </div>
      {item.accounts?.length ? (
        <ul className='divide-y divide-border/60'>
          {item.accounts.map((account, index) => (
            <li key={index} className='grid items-center gap-3 py-4 md:grid-cols-[minmax(0,1fr)_auto]'>
              <div className='min-w-0'>
                <p className='font-medium'>
                  {Object.hasOwn(UsageAccountGroup, account.group)
                    ? translate(`accountGroups.${account.group}`)
                    : translate('accountGroups.UNKNOWN')}
                </p>
                <p className='mt-1 text-muted-foreground [overflow-wrap:anywhere]'>
                  {account.email || translate('emailUnavailable')}
                </p>
              </div>
              <dl className='grid grid-cols-2 gap-3 text-right md:gap-6'>
                {(['responses', 'totalTokens'] as const).map((field) => (
                  <div key={field} className='min-w-0'>
                    <dt className='text-xs text-muted-foreground'>
                      {translate(field === 'totalTokens' ? 'tokens' : field)}
                    </dt>
                    <dd className='mt-1 font-mono tabular-nums [overflow-wrap:anywhere]'>
                      {formatNumber(account[field])}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <p className='py-4 text-muted-foreground'>{translate('emptyAccounts')}</p>
      )}
    </section>
  )
}
