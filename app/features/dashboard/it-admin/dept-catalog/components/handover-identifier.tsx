import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

export function HandoverIdentifier({ kind, id }: { kind: 'subscription' | 'application'; id: string }) {
  const { t: translate } = useTranslation('itCatalog')
  const subscription = kind === 'subscription'
  return (
    <details className='min-w-0 text-xs'>
      <summary className='min-h-11 cursor-pointer content-center font-medium text-primary-ink hover:underline md:min-h-8'>
        {translate(subscription ? 'handoverId' : 'viewApplicationId')}
      </summary>
      <div className='flex flex-wrap items-center gap-2'>
        <span className='select-all break-all font-mono tabular-nums'>{id}</span>
        <button
          type='button'
          className='min-h-11 rounded-md px-2 font-medium text-primary-ink hover:underline'
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(id)
              toast.success(translate(subscription ? 'handoverCopied' : 'applicationCopied'), { id: 'handover-copy' })
            } catch {
              toast.error(translate('handoverManual'), { id: 'handover-copy' })
            }
          }}
        >
          {translate(subscription ? 'handoverCopy' : 'copyApplicationId')}
        </button>
      </div>
    </details>
  )
}
