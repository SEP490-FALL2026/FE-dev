import { useState } from 'react'
import { Link } from 'react-router'
import type { AccountCandidatesResponseDtoDataItemsItem } from '~/shared/api/generated/model/app-users/accountCandidatesResponseDtoDataItemsItem'
import { useTranslation } from 'react-i18next'
import { useAccountCandidatesList } from '~/shared/api/generated/operations/app-users/account-candidates-list'
import { useAppUserCreate } from '~/shared/api/generated/operations/app-users/app-user-create'
import { AdminField, AdminFormDialog } from '../../shared/components/admin-form'
import { AdminQueryState } from '../../shared/components/admin-query-state'
import { AdminSelect } from '../../shared/components/admin-select'
import { useAdminMutationFeedback } from '../../shared/hooks/use-admin-mutation-feedback'
import { directRoles, type DirectRole } from '../enums/direct-role'
import { accountWriteKeys } from '../hooks/use-super-admin-accounts'
import { useAccountWriteGuard } from '../hooks/use-account-write-guard'
import { useAdminSearch } from '../../shared/hooks/use-admin-search'

export function AccountInviteDialog({ onClose }: { onClose: () => void }) {
  const { t: translate } = useTranslation('adminAccounts')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<AccountCandidatesResponseDtoDataItemsItem>()
  const employeeId = selected?.id ?? ''
  const [role, setRole] = useState<DirectRole>('EMPLOYEE')
  const [invalid, setInvalid] = useState(false)
  const debouncedSearch = useAdminSearch(search)
  const candidates = useAccountCandidatesList(
    { ...(debouncedSearch ? { search: debouncedSearch } : {}) },
    { query: { retry: false } }
  )
  const items = candidates.data?.data?.items ?? []
  const employee = items.find((candidate) => candidate.id === employeeId) ?? selected
  const email = employee?.workEmail?.trim()
  const feedback = useAdminMutationFeedback(accountWriteKeys(undefined, employeeId), onClose)
  const guard = useAccountWriteGuard()
  const mutation = useAppUserCreate({
    mutation: {
      ...feedback,
      retry: false,
      onError: async (error) => {
        guard.onError(error)
        await feedback.onError(error)
      },
      onSettled: guard.release
    }
  })
  return (
    <AdminFormDialog
      title={translate('invite')}
      onClose={onClose}
      pending={mutation.isPending}
      submitLabel={guard.remaining ? translate('retryIn', { count: guard.remaining }) : translate('inviteSubmit')}
      submitDisabled={guard.remaining > 0 || !email}
      onSubmit={(event) => {
        event.preventDefault()
        if (mutation.isPending) return
        if (!employeeId) {
          setInvalid(true)
          return
        }
        if (email && guard.acquire()) mutation.mutate({ data: { employeeId, role } })
      }}
    >
      <AdminField label={translate('employee')} required error={invalid ? translate('selectEmployee') : undefined}>
        <AdminSelect
          required
          value={employeeId}
          invalid={invalid}
          onChange={(next) => {
            setSelected(items.find((candidate) => candidate.id === next))
            setInvalid(false)
          }}
          onSearchChange={setSearch}
          selectedLabel={employee?.fullName ?? ''}
          loading={candidates.isFetching}
          options={items.map((candidate) => ({
            value: candidate.id,
            label: candidate.fullName,
            description: [
              candidate.employeeCode,
              candidate.department,
              candidate.workEmail || translate('missingWorkEmail')
            ]
              .filter(Boolean)
              .join(' · ')
          }))}
          placeholder={translate('ui.pickCandidate')}
          emptyText={translate('ui.noCandidates')}
        />
      </AdminField>
      {candidates.isError && <AdminQueryState query={candidates}>{null}</AdminQueryState>}
      {employee && (
        <div aria-live='polite' className='break-words text-sm'>
          {email ? (
            <p>{translate('invitationRecipient', { email })}</p>
          ) : (
            <>
              <p className='text-warning-ink'>{translate('missingWorkEmail')}</p>
              <Link
                className='font-medium text-primary-ink underline underline-offset-4'
                to={`/dashboard/super-admin/personnel/correct?employeeId=${encodeURIComponent(employeeId)}`}
                onClick={onClose}
              >
                {translate('updateProfile')}
              </Link>
            </>
          )}
        </div>
      )}
      <fieldset className='grid gap-2'>
        <legend className='mb-1 text-sm font-medium'>{translate('role')}</legend>
        <p className='mt-2 text-xs leading-relaxed text-muted-foreground'>{translate('spendingApproverInviteHelp')}</p>
        {directRoles
          .filter((value) => value !== 'SPENDING_APPROVER')
          .map((value) => (
            <label
              key={value}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm transition-colors duration-150 ${role === value ? 'border-primary/40 bg-primary-soft text-primary-ink' : 'border-border hover:bg-surface-subtle'}`}
            >
              <input
                type='radio'
                name='role'
                className='size-4 accent-primary'
                checked={role === value}
                onChange={() => setRole(value)}
              />
              {translate(`roles.${value}`)}
            </label>
          ))}
      </fieldset>
    </AdminFormDialog>
  )
}
