import { useItEvidenceUpload } from '../../shared/hooks/use-it-evidence-upload'
import { ItEvidenceUpload } from '../../shared/components/it-evidence-upload'
import { getItEvidenceQueryKey } from '../../shared/components/it-evidence-files'
import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { QueryKey } from '@tanstack/react-query'
import type { SaasIssueResponseDtoData } from '~/shared/api/generated/model/saas-issues/saasIssueResponseDtoData'
import { useSaasIssueTransition } from '~/shared/api/generated/operations/saas-issues/saas-issue-transition'
import { useSaasIssueMarkDuplicate } from '~/shared/api/generated/operations/saas-issues/saas-issue-mark-duplicate'
import { ItField, ItFormDialog, itInputClass } from '../../shared/components/it-form'
import { useItMutationFeedback } from '../../shared/hooks/use-it-mutation-feedback'
import { ISSUE_STATE, nextIssueStates } from '../enums/issue-state'
import { IssueOriginalPicker } from './issue-original-picker'

export function IssueTransitionDialog({
  issue,
  canAct,
  mode,
  queryKeys,
  onClose
}: {
  issue: NonNullable<SaasIssueResponseDtoData>
  canAct: boolean
  mode: 'transition' | 'duplicate'
  queryKeys: readonly QueryKey[]
  onClose: () => void
}) {
  const upload = useItEvidenceUpload('SAAS_ISSUE_EVIDENCE')
  const { t: evidenceText } = useTranslation('itEvidence')
  const { t: translate } = useTranslation('itIssues')
  const states = nextIssueStates(issue.state)
  const [to, setTo] = useState(states[0] ?? ISSUE_STATE.IN_PROGRESS)
  const [text, setText] = useState('')
  const [vendorTicketRef, setVendorTicketRef] = useState('')
  const [originalId, setOriginalId] = useState('')
  const requiresFiles = mode === 'duplicate' || to === ISSUE_STATE.RESOLVED
  const feedback = useItMutationFeedback([...queryKeys, getItEvidenceQueryKey('SAAS_ISSUE', issue.id)], onClose)
  const mutationFeedback = {
    ...feedback,
    onError: async (error: unknown) => {
      upload.reject(error)
      await feedback.onError(error)
    }
  }
  const transition = useSaasIssueTransition({ mutation: mutationFeedback })
  const duplicate = useSaasIssueMarkDuplicate({ mutation: mutationFeedback })
  return (
    <ItFormDialog
      title={translate(mode === 'duplicate' ? 'duplicate' : 'transition')}
      pending={transition.isPending || duplicate.isPending || upload.pending}
      onClose={onClose}
      submitLabel={translate('save')}
      submitDisabled={!canAct || (requiresFiles && !upload.ready) || (mode === 'duplicate' && !originalId)}
      onSubmit={(event) => {
        event.preventDefault()
        if (!canAct || (requiresFiles && !upload.ready) || transition.isPending || duplicate.isPending) return
        if (mode === 'duplicate') {
          if (originalId.trim())
            duplicate.mutate({
              id: issue.id,
              data: { ofIssueId: originalId.trim(), reason: text.trim(), evidenceDocumentIds: upload.ids }
            })
          return
        }
        if (!states.includes(to) || (to === ISSUE_STATE.WAITING_REPORTER && !text.trim())) return
        transition.mutate({
          id: issue.id,
          data: {
            to,
            ...(to === ISSUE_STATE.RESOLVED ? { evidenceDocumentIds: upload.ids } : {}),
            ...(text.trim()
              ? to === ISSUE_STATE.RESOLVED
                ? { resolution: text.trim() }
                : { message: text.trim() }
              : {}),
            ...(vendorTicketRef.trim() ? { vendorTicketRef: vendorTicketRef.trim() } : {})
          }
        })
      }}
    >
      {mode === 'duplicate' ? (
        <IssueOriginalPicker
          issueId={issue.id}
          departmentId={issue.department?.id}
          value={originalId}
          onChange={setOriginalId}
        />
      ) : (
        <ItChoiceSelect
          label={translate('state')}
          required
          value={to}
          options={states.map((value) => ({ value, label: translate(`states.${value}`) }))}
          onChange={(value) => {
            const next = states.find((state) => state === value)
            if (next) setTo(next)
          }}
        />
      )}
      <ItField label={requiresFiles ? evidenceText('note') : translate('message')}>
        <textarea
          required={mode === 'transition' && to === ISSUE_STATE.WAITING_REPORTER}
          maxLength={mode === 'duplicate' ? 1000 : 2000}
          className={itInputClass}
          placeholder={translate(
            mode === 'duplicate'
              ? 'reasonPlaceholder'
              : to === ISSUE_STATE.RESOLVED
                ? 'resolutionPlaceholder'
                : 'messagePlaceholder'
          )}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </ItField>
      {mode === 'transition' && to === ISSUE_STATE.WAITING_PROVIDER && (
        <ItField label={translate('vendorTicket')} hint={translate('fieldHints.vendorTicket')}>
          <input
            maxLength={100}
            className={itInputClass}
            placeholder={translate('ticketPlaceholder')}
            value={vendorTicketRef}
            onChange={(event) => setVendorTicketRef(event.target.value)}
          />
        </ItField>
      )}
      {requiresFiles && <ItEvidenceUpload upload={upload} disabled={transition.isPending || duplicate.isPending} />}
      <p className='text-xs text-muted-foreground'>{translate('secretHint')}</p>
    </ItFormDialog>
  )
}
