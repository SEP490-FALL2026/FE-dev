import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useApplicationList } from '~/shared/api/generated/operations/applications/application-list'
import { usePlanList } from '~/shared/api/generated/operations/plans/plan-list'
import type {
  DepartmentSoftwareProposalAcceptBody,
  DepartmentSoftwareProposalListResponseDtoDataItemsItem
} from '~/shared/api/generated/model/department-software-proposals'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { ItPagination } from '../../shared/components/it-pagination'
import { ItQueryState } from '../../shared/components/it-query-state'

export function ProposalAcceptDialog({
  proposal,
  page,
  canAct,
  pending,
  errorCode,
  onEdit,
  onClose,
  onSubmit
}: {
  proposal: DepartmentSoftwareProposalListResponseDtoDataItemsItem
  page: number
  canAct: boolean
  pending: boolean
  errorCode?: string
  onEdit?: () => void
  onClose: () => void
  onSubmit: (body: DepartmentSoftwareProposalAcceptBody) => void
}) {
  const { t } = useTranslation('itDepartmentSoftware')
  const [urlParams] = useSearchParams()
  const returnParams = new URLSearchParams(urlParams)
  returnParams.set('reviewProposal', proposal.proposalId)
  returnParams.set('proposalPage', String(page))
  returnParams.set('softwareView', 'proposals')
  const catalogParams = new URLSearchParams({ tab: 'dept-catalog', returnTo: returnParams.toString() })
  const [applicationId, setApplication] = useState('')
  const [planId, setPlan] = useState('')
  const [applicationLabel, setApplicationLabel] = useState('')
  const [planLabel, setPlanLabel] = useState('')
  const [appPage, setAppPage] = useState(1)
  const [planPage, setPlanPage] = useState(1)
  const applications = useApplicationList({ status: 'APPROVED', page: appPage, pageSize: 100 })
  const plans = usePlanList(
    { applicationId, status: 'APPROVED', page: planPage, pageSize: 100 },
    { query: { enabled: !!applicationId } }
  )
  return (
    <ItFormDialog
      wide
      title={t('acceptReview.title')}
      pending={pending}
      submitDisabled={!canAct}
      submitLabel={t('proposals.accept')}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (!canAct || pending) return
        const form = new FormData(event.currentTarget)
        const controlLevel = String(form.get('controlLevel'))
        const securityEvidence = String(form.get('securityEvidence'))
        const dataLocation = String(form.get('dataLocation') ?? '').trim()
        const securityOpinion = String(form.get('securityOpinion') ?? '').trim()
        if (
          !applicationId ||
          !planId ||
          !dataLocation ||
          (proposal.intake?.dataClass === 'SENSITIVE' && !securityOpinion)
        )
          return
        if (
          !['FULL', 'PARTIAL', 'UNCONTROLLABLE'].includes(controlLevel) ||
          !['SOC2', 'ISO27001', 'OTHER', 'NONE'].includes(securityEvidence)
        )
          return
        onSubmit({
          applicationId,
          planId,
          review: {
            adminConsole: form.has('adminConsole'),
            sso: form.has('sso'),
            memberExport: form.has('memberExport'),
            controlLevel: controlLevel as DepartmentSoftwareProposalAcceptBody['review']['controlLevel'],
            securityEvidence: securityEvidence as DepartmentSoftwareProposalAcceptBody['review']['securityEvidence'],
            dataLocation,
            securityOpinion: securityOpinion || null
          }
        })
      }}
    >
      <p className='text-sm'>{proposal.intake?.softwareName ?? proposal.applicationName}</p>
      <Link className='text-sm text-primary underline' to={{ search: `?${catalogParams}` }}>
        {t('acceptReview.openCatalog')}
      </Link>
      <ItQueryState query={applications}>
        <ItField
          label={t('acceptReview.application')}
          error={
            errorCode === 'DEPARTMENT_SOFTWARE.APPLICATION_MISMATCH' ? t('acceptReview.applicationMismatch') : undefined
          }
        >
          <select
            required
            value={applicationId}
            className={itInputClass}
            onChange={(event) => {
              setApplication(event.target.value)
              setApplicationLabel(event.target.selectedOptions[0]?.text ?? '')
              setPlan('')
              setPlanLabel('')
              setPlanPage(1)
              onEdit?.()
            }}
          >
            <option value=''>{t('acceptReview.choose')}</option>
            {applicationId && !applications.data?.data?.items.some((item) => item.id === applicationId) && (
              <option value={applicationId}>{applicationLabel || applicationId}</option>
            )}
            {applications.data?.data?.items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </ItField>
        {(appPage > 1 || (applications.data?.data?.pagination.totalItems ?? 0) > 100) && (
          <ItPagination
            page={appPage}
            pageSize={100}
            total={applications.data?.data?.pagination.totalItems ?? 0}
            onChange={setAppPage}
          />
        )}
      </ItQueryState>
      {applicationId && (
        <ItQueryState query={plans}>
          <ItField
            label={t('acceptReview.plan')}
            error={errorCode === 'DEPARTMENT_SOFTWARE.KIND_MISMATCH' ? t('acceptReview.kindMismatch') : undefined}
          >
            <select
              required
              value={planId}
              className={itInputClass}
              onChange={(event) => {
                setPlan(event.target.value)
                setPlanLabel(event.target.selectedOptions[0]?.text ?? '')
                onEdit?.()
              }}
            >
              <option value=''>{t('acceptReview.choose')}</option>
              {planId && !plans.data?.data?.items.some((item) => item.id === planId) && (
                <option value={planId}>{planLabel || planId}</option>
              )}
              {plans.data?.data?.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </ItField>
          {(planPage > 1 || (plans.data?.data?.pagination.totalItems ?? 0) > 100) && (
            <ItPagination
              page={planPage}
              pageSize={100}
              total={plans.data?.data?.pagination.totalItems ?? 0}
              onChange={setPlanPage}
            />
          )}
        </ItQueryState>
      )}
      <div className='grid gap-3 sm:grid-cols-2'>
        <ItField label={t('acceptReview.control')}>
          <select name='controlLevel' required defaultValue='' className={itInputClass}>
            <option value=''>{t('acceptReview.choose')}</option>
            {(['FULL', 'PARTIAL', 'UNCONTROLLABLE'] as const).map((value) => (
              <option key={value} value={value}>
                {t(`acceptReview.controls.${value}`)}
              </option>
            ))}
          </select>
        </ItField>
        <ItField label={t('acceptReview.evidence')}>
          <select name='securityEvidence' required defaultValue='' className={itInputClass}>
            <option value=''>{t('acceptReview.choose')}</option>
            {(['SOC2', 'ISO27001', 'OTHER', 'NONE'] as const).map((value) => (
              <option key={value} value={value}>
                {t(`acceptReview.evidenceValues.${value}`)}
              </option>
            ))}
          </select>
        </ItField>
      </div>
      {(['adminConsole', 'sso', 'memberExport'] as const).map((key) => (
        <label key={key} className='flex min-h-11 items-center gap-2'>
          <input type='checkbox' name={key} />
          {t(`acceptReview.${key}`)}
        </label>
      ))}
      <ItField label={t('acceptReview.dataLocation')}>
        <input name='dataLocation' required maxLength={200} className={itInputClass} />
      </ItField>
      <ItField
        label={t('acceptReview.securityOpinion')}
        required={
          proposal.intake?.dataClass === 'SENSITIVE' || errorCode === 'DEPARTMENT_SOFTWARE.SECURITY_OPINION_REQUIRED'
        }
        error={
          errorCode === 'DEPARTMENT_SOFTWARE.SECURITY_OPINION_REQUIRED' ? t('acceptReview.securityRequired') : undefined
        }
      >
        <textarea
          name='securityOpinion'
          required={
            proposal.intake?.dataClass === 'SENSITIVE' || errorCode === 'DEPARTMENT_SOFTWARE.SECURITY_OPINION_REQUIRED'
          }
          onChange={() => onEdit?.()}
          maxLength={2000}
          className={itInputClass}
        />
      </ItField>
    </ItFormDialog>
  )
}
