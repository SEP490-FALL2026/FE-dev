import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import type {
  GroupBodyDto,
  GroupCheckResponseDtoData,
  PreviewResponseDtoDataPreview,
  SubmitBodyDto
} from '~/shared/api/generated/model'
import { accessRequestSubmit } from '~/shared/api/generated/operations/access-requests/access-request-submit'
import { accessRequestPreview } from '~/shared/api/generated/operations/access-requests/access-request-preview'
import { accessRequestPropose } from '~/shared/api/generated/operations/access-requests/access-request-propose'
import { accessRequestRenewalSubmit } from '~/shared/api/generated/operations/access-requests/access-request-renewal-submit'
import { accessRequestDraftSave } from '~/shared/api/generated/operations/access-requests/access-request-draft-save'
import { getAccessRequestDraftListQueryKey } from '~/shared/api/generated/operations/access-requests/access-request-draft-list'
import { groupRequestCheck } from '~/shared/api/generated/operations/group-requests/group-request-check'
import { groupRequestSubmit } from '~/shared/api/generated/operations/group-requests/group-request-submit'
import { returnRequestSubmit } from '~/shared/api/generated/operations/return-requests/return-request-submit'
import { getReturnRequestListQueryKey } from '~/shared/api/generated/operations/return-requests/return-request-list'
import { getMeAccessRequestListQueryKey } from '~/shared/api/generated/operations/me/me-access-request-list'
import { useEmployeeFeedback } from '../../shared/hooks/use-employee-feedback'
import { DRAFT_KIND } from '../../shared/enums/draft-kind'
import { getMeSoftwareRightListQueryKey } from '~/shared/api/generated/operations/me/me-software-right-list'
import axios from 'axios'
import { getMeDepartmentTransferGetQueryKey } from '~/shared/api/generated/operations/me/me-department-transfer-get'
import { readTermMonths, termMonthsPayload } from '~/entities/request/term-months'
import { requestTicketSubmit } from '~/shared/api/generated/operations/request-tickets/request-ticket-submit'
import { localizedSuccessMessage } from '~/shared/api/localized-messages'

export type RequestMode = 'individual' | 'group' | 'proposal' | 'renewal' | 'return'
export type GroupSelection = {
  employeeId: string
  fullName: string
  workEmail?: string
}

export function readRequestFields(form: HTMLFormElement) {
  const fields = new FormData(form)
  const read = (name: string) => String(fields.get(name) ?? '').trim()
  return {
    planId: read('planId'),
    ...(read('switchFromAssignmentId') ? { switchFromAssignmentId: read('switchFromAssignmentId') } : {}),
    businessReason: read('businessReason'),
    termMonths: readTermMonths(fields),
    assignmentId: read('assignmentId'),
    extensionMonths: Number(read('extensionMonths')),
    longTerm: read('longTerm') === 'on',
    softwareName: read('softwareName'),
    homepageUrl: read('homepageUrl'),
    purpose: read('purpose'),
    dataDescription: read('dataDescription'),
    expectedUsers: Number(read('expectedUsers'))
  }
}

export type RequestFields = ReturnType<typeof readRequestFields> & {
  additionalSoftware?: SubmitBodyDto[]
  ticketEligible?: boolean
}
type Fields = RequestFields
type PreviewResult = {
  fingerprint: string
  canSubmit: boolean
  preview?: PreviewResponseDtoDataPreview
  groupCheck?: NonNullable<GroupCheckResponseDtoData>
  additional?: PreviewResult[]
}
export function requestPayload(fields: Fields): SubmitBodyDto {
  const { planId, businessReason, termMonths, switchFromAssignmentId } = fields
  return {
    planId,
    businessReason,
    ...termMonthsPayload(termMonths),
    ...(switchFromAssignmentId ? { switchFromAssignmentId } : {})
  }
}

export function useLiveRequestForm(
  mode: RequestMode,
  onCreated: (id: string, returned?: boolean, ticket?: boolean, multiple?: boolean) => void,
  onDraftSaved: () => void
) {
  const [renewalWindow, setRenewalWindow] = useState<{ assignmentId: string; opensOn?: string } | null>(null)
  const [members, setMembers] = useState<GroupSelection[]>([])
  const sent = useRef(new Map<string, string>())
  const [sentCount, setSentCount] = useState(0)
  const [itemErrors, setItemErrors] = useState<Record<number, string>>({})
  const submitLock = useRef(false)
  const feedback = useEmployeeFeedback([
    getAccessRequestDraftListQueryKey(),
    getReturnRequestListQueryKey(),
    getMeSoftwareRightListQueryKey(),
    getMeAccessRequestListQueryKey(),
    getMeDepartmentTransferGetQueryKey()
  ])
  const groupPayload = (fields: Fields): GroupBodyDto => ({
    planId: fields.planId,
    businessReason: fields.businessReason,
    ...termMonthsPayload(fields.termMonths),
    lines: members.map(({ employeeId }) => ({ employeeId }))
  })
  const fingerprint = (fields: Fields) =>
    JSON.stringify({
      mode,
      planId: fields.planId,
      termMonths: fields.termMonths ?? null,
      switchFromAssignmentId: fields.switchFromAssignmentId,
      additionalSoftware: fields.additionalSoftware?.map(({ planId, termMonths, switchFromAssignmentId }) => ({
        planId,
        termMonths,
        switchFromAssignmentId
      })),
      members: members.map(({ employeeId }) => employeeId)
    })
  const preview = useMutation({
    retry: false,
    mutationFn: async (fields: Fields): Promise<PreviewResult> => {
      if (mode === 'group' && fields.additionalSoftware?.length) throw new Error('Group requests accept one plan')
      setItemErrors({})
      const checkOne = async (item: SubmitBodyDto): Promise<PreviewResult> => {
        if (sent.current.has(item.planId)) return { fingerprint: fingerprint(fields), canSubmit: true }
        if (mode === 'group') {
          const response = await groupRequestCheck(
            groupPayload({ ...fields, ...item, termMonths: item.termMonths ?? undefined })
          )
          const checked = response.data
          return {
            fingerprint: fingerprint(fields),
            canSubmit:
              !!checked &&
              checked.plan.eligible === true &&
              !checked.tooFewLines &&
              !checked.tooManyLines &&
              !checked.termRefusal &&
              checked.lines.length === members.length &&
              checked.lines.every((line) => line.ok),
            groupCheck: checked ?? undefined
          }
        }
        const response = await accessRequestPreview({
          planId: item.planId,
          ...(item.switchFromAssignmentId ? { switchFromAssignmentId: item.switchFromAssignmentId } : {}),
          ...termMonthsPayload(item.termMonths ?? undefined)
        })
        return {
          fingerprint: fingerprint(fields),
          canSubmit: response.data?.preview.canSubmit === true,
          preview: response.data?.preview
        }
      }
      const results = await Promise.all([requestPayload(fields), ...(fields.additionalSoftware ?? [])].map(checkOne))
      return {
        ...results[0],
        fingerprint: fingerprint(fields),
        canSubmit: results.every((item) => item.canSubmit),
        additional: results.slice(1)
      }
    },
    onError: feedback.onReadError
  })
  const previewResult = preview.data ?? null
  const submit = useMutation({
    retry: false,
    mutationFn: async ({ fields, draft }: { fields: Fields; draft: boolean }) => {
      if (mode === 'group' && fields.additionalSoftware?.length) throw new Error('Group requests accept one plan')
      const payload = requestPayload(fields)
      if (draft) {
        if (fields.additionalSoftware?.length) throw new Error('Multiple drafts are not supported')
        const response = await accessRequestDraftSave(
          mode === 'group'
            ? { ...groupPayload(fields), kind: DRAFT_KIND.GROUP }
            : { ...payload, kind: DRAFT_KIND.INDIVIDUAL }
        )
        return { draft: true, id: undefined, messageText: localizedSuccessMessage(response) }
      }
      if (
        (mode === 'individual' || mode === 'group') &&
        (!previewResult?.canSubmit || previewResult.fingerprint !== fingerprint(fields))
      )
        throw new Error('Preview required')
      if (mode === 'individual' || mode === 'group') {
        const items = [payload, ...(fields.additionalSoftware ?? [])]
        if (items.length > 1 && mode === 'individual' && fields.ticketEligible) {
          const response = await requestTicketSubmit({ items })
          return { id: response.data?.ticket.id, ticket: true, messageText: localizedSuccessMessage(response) }
        }
        let messageText: string | undefined
        for (const item of items) {
          if (sent.current.has(item.planId)) continue
          const response =
            mode === 'group'
              ? await groupRequestSubmit(groupPayload({ ...fields, ...item, termMonths: item.termMonths ?? undefined }))
              : await accessRequestSubmit(item)
          const id = response.data?.request.id
          if (!id) return { id: undefined }
          if (items.length === 1) messageText = localizedSuccessMessage(response)
          sent.current.set(item.planId, id)
          setSentCount(sent.current.size)
        }
        return { id: sent.current.get(payload.planId), multiple: items.length > 1, messageText }
      }
      if (mode === 'proposal') {
        const { softwareName, homepageUrl, purpose, dataDescription, expectedUsers, termMonths } = fields
        const response = await accessRequestPropose({
          softwareName,
          homepageUrl,
          purpose,
          dataDescription,
          expectedUsers,
          ...termMonthsPayload(termMonths)
        })
        return { id: response.data?.request.id, messageText: localizedSuccessMessage(response) }
      }
      if (mode === 'renewal') {
        const { assignmentId, extensionMonths, longTerm, businessReason } = fields
        const response = await accessRequestRenewalSubmit({
          assignmentId,
          businessReason,
          ...(longTerm ? { longTerm: true as const } : { extensionMonths })
        })
        return { id: response.data?.request.id, messageText: localizedSuccessMessage(response) }
      }
      const response = await returnRequestSubmit({ assignmentId: fields.assignmentId, reason: fields.businessReason })
      return {
        id: response.data?.returnRequest.id,
        returned: true,
        messageText: localizedSuccessMessage(response)
      }
    },
    onSuccess: async (result) => {
      if (!result.draft && !result.id) {
        feedback.markUnknownOutcome()
        return
      }
      await feedback.onSuccess(result)
      if (!feedback.isActive()) return
      if (result.draft) onDraftSaved()
      else if (result.id) onCreated(result.id, result.returned, result.ticket, result.multiple)
    },
    onError: (error, variables) => {
      if (axios.isAxiosError<{ error?: { details?: { items?: { position: number; reason: string }[] } } }>(error)) {
        setItemErrors(
          Object.fromEntries(
            (error.response?.data.error?.details?.items ?? []).map((item) => [item.position, item.reason])
          )
        )
      }
      if (
        axios.isAxiosError<{ error?: { code?: string; details?: { opensOn?: string } } }>(error) &&
        error.response?.data.error?.code === 'RENEWAL_REQUEST.WINDOW_NOT_OPEN'
      ) {
        setRenewalWindow({
          assignmentId: variables.fields.assignmentId,
          opensOn: error.response.data.error.details?.opensOn
        })
      }
      if (
        axios.isAxiosError<{ error?: { code?: string } }>(error) &&
        (error.response?.status === 409 ||
          error.response?.status === 422 ||
          error.response?.data.error?.code === 'GROUP_REQUEST.LINES_REFUSED')
      )
        preview.reset()
      return feedback.onError(error)
    },
    onSettled: () => {
      submitLock.current = false
    }
  })
  return {
    sentCount,
    itemErrors,
    renewalWindow,
    members,
    setMembers,
    previewResult,
    clearPreview: () => preview.reset(),
    preview,
    submit: {
      ...submit,
      mutate: (variables: Parameters<typeof submit.mutate>[0]) => {
        if (
          !submitLock.current &&
          !feedback.blocked &&
          !(mode === 'renewal' && renewalWindow?.assignmentId === variables.fields.assignmentId)
        ) {
          submitLock.current = true
          submit.mutate(variables)
        }
      }
    },
    feedback,
    fingerprint
  }
}
