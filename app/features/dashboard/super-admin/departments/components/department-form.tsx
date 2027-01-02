import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { DepartmentResponseDtoData } from '~/shared/api/generated/model'
import {
  getDepartmentListQueryKey,
  getDepartmentGetQueryKey,
  useDepartmentCreate
} from '~/shared/api/generated/operations/departments'
import { AdminField, AdminFormDialog, adminInputClass } from '../../shared/components/admin-form'
import { AdminSelect, type SearchableOption } from '../../shared/components/admin-select'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'
import { DepartmentItAdminSelect } from './department-it-admin-select'
import { organizationSummaryQueryKeys } from '../hooks/organization-query-keys'
import { useDepartmentEditor, type HeadChange } from '../hooks/use-department-editor'
import { DepartmentHeadPicker } from './department-head-picker'

import { organizationToday } from '~/shared/lib/organization-today'

function readItAdminLoad(result: unknown): {
  inChargeCount: number
  substituteCount: number
  overLimit: boolean
} | null {
  if (!result || typeof result !== 'object' || !('data' in result)) return null
  const data = result.data
  if (!data || typeof data !== 'object' || !('itAdminLoad' in data)) return null
  const load = data.itAdminLoad
  if (
    !load ||
    typeof load !== 'object' ||
    !('overLimit' in load) ||
    !('inChargeCount' in load) ||
    !('substituteCount' in load)
  )
    return null
  if (
    typeof load.overLimit !== 'boolean' ||
    typeof load.inChargeCount !== 'number' ||
    typeof load.substituteCount !== 'number'
  )
    return null
  return {
    overLimit: load.overLimit,
    inChargeCount: load.inChargeCount,
    substituteCount: load.substituteCount
  }
}

export function DepartmentForm({
  department,
  onClose
}: {
  department?: NonNullable<DepartmentResponseDtoData>
  onClose: () => void
}) {
  const { t: translate } = useTranslation('adminOrganization')
  const [selectedHead, setSelectedHead] = useState<SearchableOption | null>(null)
  const [headChange, setHeadChange] = useState<HeadChange>('keep')
  const [itAdminReady, setItAdminReady] = useState(false)
  const [effectiveFrom, setEffectiveFrom] = useState(organizationToday)
  const minimumDate = organizationToday()
  const editor = useDepartmentEditor(department, onClose)
  const errorId = useId()
  const feedback = useAdminMutationFeedback(
    [
      ...organizationSummaryQueryKeys,
      getDepartmentListQueryKey(),
      ...(department ? [getDepartmentGetQueryKey(department.id)] : [])
    ],
    onClose
  )
  const create = useDepartmentCreate({
    mutation: {
      ...feedback,
      retry: false,
      onSuccess: async (result) => {
        const itAdminLoad = readItAdminLoad(result)
        await feedback.onSuccess(result)
        if (itAdminLoad?.overLimit) {
          toast.warning(
            translate('editor.itAdminOverLimit', {
              inCharge: itAdminLoad.inChargeCount,
              substitute: itAdminLoad.substituteCount
            }),
            { id: 'admin-department-create-load' }
          )
        }
      }
    }
  })
  const error = editor.fieldError
  return (
    <AdminFormDialog
      page={Boolean(department)}
      title={translate(department ? 'editDepartment' : 'createDepartment')}
      onClose={onClose}
      pending={create.isPending || editor.pending}
      submitDisabled={
        (headChange === 'assign' && !selectedHead) ||
        (!department && !itAdminReady) ||
        (editor.reviewRequired && (!editor.reviewed || !editor.latest))
      }
      onSubmit={(event) => {
        event.preventDefault()
        if (create.isPending || editor.pending) return
        if (!event.currentTarget.checkValidity()) {
          event.currentTarget.reportValidity()
          return
        }
        const form = new FormData(event.currentTarget)
        const data = {
          name: String(form.get('name')).trim(),
          function: String(form.get('function') ?? '').trim() || null,
          itAdminEmployeeId: String(form.get('itAdminEmployeeId') ?? '').trim() || null
        }
        if (department)
          void editor.save({
            ...data,
            headChange,
            effectiveFrom,
            employeeId: String(form.get('employeeId') ?? '').trim()
          })
        else create.mutate({ data: { ...data, code: String(form.get('code')).trim() } })
      }}
    >
      <section className='grid gap-4'>
        <h3 className='section-accent font-semibold'>{translate('departmentDetails')}</h3>
        {!department && (
          <AdminField label={translate('code')}>
            <input
              required
              name='code'
              className={adminInputClass}
              minLength={2}
              maxLength={20}
              pattern='[A-Za-z0-9]+(-[A-Za-z0-9]+)*'
              placeholder={translate('editor.codePlaceholder')}
            />
          </AdminField>
        )}
        <AdminField label={translate('name')}>
          <input
            required
            name='name'
            className={adminInputClass}
            maxLength={200}
            pattern='.*\S.*'
            defaultValue={department?.name}
            placeholder={translate('editor.namePlaceholder')}
            aria-invalid={error?.code === 'DEPARTMENT.NAME_INVALID' || editor.invalidFields.has('name') || undefined}
            aria-describedby={
              error?.code === 'DEPARTMENT.NAME_INVALID' || editor.invalidFields.has('name') ? errorId : undefined
            }
          />
        </AdminField>
        <AdminField label={translate('function')}>
          <textarea
            name='function'
            className={adminInputClass}
            maxLength={1000}
            defaultValue={department?.function ?? ''}
            placeholder={translate('editor.functionPlaceholder')}
            aria-invalid={editor.invalidFields.has('function') || undefined}
            aria-describedby={editor.invalidFields.has('function') ? errorId : undefined}
          />
        </AdminField>
        <DepartmentItAdminSelect
          onReadyChange={setItAdminReady}
          invalid={error?.code === 'DEPARTMENT.IT_ADMIN_INVALID' || editor.invalidFields.has('itAdminEmployeeId')}
          descriptionId={
            error?.code === 'DEPARTMENT.IT_ADMIN_INVALID' || editor.invalidFields.has('itAdminEmployeeId')
              ? errorId
              : undefined
          }
          initialId={department?.itAdmin?.employeeId}
          initialLabel={
            department?.itAdmin ? `${department.itAdmin.employeeCode} — ${department.itAdmin.fullName}` : ''
          }
        />
      </section>
      {department && (
        <section className='grid gap-4 border-t border-border pt-4'>
          <div>
            <h3 className='section-accent font-semibold'>{translate('head')}</h3>
            <p className='mt-1 text-sm text-muted-foreground'>
              {department.head
                ? `${department.head.employeeCode} — ${department.head.fullName}`
                : translate('unassigned')}
            </p>
          </div>
          <AdminField label={translate('editor.headChoice')}>
            <AdminSelect
              value={headChange}
              onChange={(next) => {
                if (next !== headChange) setSelectedHead(null)
                if (next === 'keep' || next === 'assign' || next === 'vacate') setHeadChange(next)
              }}
              options={(['keep', 'assign', 'vacate'] as const)
                .filter((choice) => choice !== 'vacate' || department.head)
                .map((choice) => ({
                  value: choice,
                  label: translate(`editor.${choice}Head`)
                }))}
              placeholder={translate('ui.pickHeadChange')}
            />
          </AdminField>
          {headChange !== 'keep' && (
            <AdminField label={translate('effectiveFrom')}>
              <input
                required
                type='date'
                name='effectiveFrom'
                className={`${adminInputClass} max-w-xs`}
                value={effectiveFrom}
                min={minimumDate}
                onChange={(event) => {
                  setSelectedHead(null)
                  setEffectiveFrom(event.target.value)
                }}
                aria-invalid={
                  error?.code === 'DEPARTMENT.HEAD_DATE_IN_PAST' ||
                  editor.invalidFields.has('effectiveFrom') ||
                  undefined
                }
                aria-describedby={
                  error?.code === 'DEPARTMENT.HEAD_DATE_IN_PAST' || editor.invalidFields.has('effectiveFrom')
                    ? errorId
                    : undefined
                }
              />
            </AdminField>
          )}
          {headChange === 'assign' && (
            <DepartmentHeadPicker
              key={effectiveFrom}
              selected={selectedHead}
              onSelect={setSelectedHead}
              departmentId={department.id}
              effectiveFrom={effectiveFrom}
              errorId={
                error && error.code !== 'DEPARTMENT.NAME_INVALID' && error.code !== 'DEPARTMENT.IT_ADMIN_INVALID'
                  ? errorId
                  : undefined
              }
            />
          )}
          {headChange === 'vacate' && <p className='text-sm text-muted-foreground'>{translate('editor.vacateHelp')}</p>}
          {error && (
            <p id={errorId} role='alert' className='min-h-5 text-sm text-danger'>
              {error.message}
            </p>
          )}
        </section>
      )}
      {editor.reviewRequired && (
        <section className='grid gap-3 border-t border-border pt-4'>
          <h3 className='section-accent font-semibold'>{translate('editor.latestTitle')}</h3>
          {editor.latest ? (
            <>
              <p className='break-words text-sm'>{editor.latest.name}</p>
              <p className='break-words text-sm text-muted-foreground'>
                {editor.latest.function ?? translate('noFunction')}
              </p>
              <p className='text-sm text-muted-foreground'>
                {translate('itAdmin')}: {editor.latest.itAdmin?.fullName ?? translate('unassigned')}
              </p>
              <p className='text-sm text-muted-foreground'>
                {translate('head')}: {editor.latest.head?.fullName ?? translate('unassigned')}
              </p>
              <label className='flex items-center gap-3 text-sm'>
                <input
                  type='checkbox'
                  className='size-5 accent-primary'
                  checked={editor.reviewed}
                  onChange={(event) => editor.setReviewed(event.target.checked)}
                />
                {translate('editor.review')}
              </label>
            </>
          ) : (
            <button type='button' className={adminInputClass} onClick={() => void editor.reread()}>
              {translate('editor.readLatest')}
            </button>
          )}
        </section>
      )}
    </AdminFormDialog>
  )
}
