import { ItChoiceSelect } from '../../shared/components/it-choice-select'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getItAdminListQueryKey, itAdminList } from '~/shared/api/generated/operations/it-admins/it-admin-list'
import {
  getWorkspaceGetQueryKey,
  workspaceAdminsSet,
  workspaceUpdate
} from '~/shared/api/generated/operations/workspaces'
import type { WorkspaceDetailResponseDtoData } from '~/shared/api/generated/model/workspaces'
import { ItField, ItFormDialog, itInputClass, itButtonClass } from '../../shared/components/it-form'
import { ItQueryState } from '../../shared/components/it-query-state'
import { useWorkspaceFeedback } from '../hooks/use-workspace-feedback'

export function WorkspaceAdminsEditor({
  workspace,
  canEdit,
  onClose
}: {
  workspace: NonNullable<WorkspaceDetailResponseDtoData>
  canEdit: boolean
  onClose: () => void
}) {
  const { t } = useTranslation('itInventory')
  const client = useQueryClient()
  const [admins, setAdmins] = useState<Parameters<typeof workspaceAdminsSet>[1]['admins']>(
    workspace.admins.map(({ employeeId, role }) => ({ employeeId, role }))
  )
  const [owner, setOwner] = useState(workspace.primaryOwner?.employeeId ?? '')
  const [ownerLimit, setOwnerLimit] = useState(workspace.ownerLimit?.toString() ?? '')
  const [adminLimit, setAdminLimit] = useState(workspace.adminLimit?.toString() ?? '')
  const [version, setVersion] = useState(workspace.updatedAt)
  const changed = workspace.updatedAt !== version
  const candidates = useQuery({
    queryKey: [...getItAdminListQueryKey(), 'workspace-admin-picker'],
    queryFn: async ({ signal }) => {
      const items = []
      for (let page = 1, pages = 1; page <= pages; page++) {
        const response = await itAdminList({ page, pageSize: 100 }, undefined, signal)
        if (!response.data) throw new Error('Missing IT administrators')
        items.push(...response.data.items)
        pages = response.data.pagination.totalPages
      }
      return items
    }
  })
  const feedback = useWorkspaceFeedback(workspace.id, onClose)
  const valid =
    canEdit &&
    !changed &&
    candidates.isSuccess &&
    !candidates.isFetching &&
    admins.length >= 2 &&
    admins.length <= 20 &&
    admins.every((admin) => candidates.data.some((candidate) => candidate.employeeId === admin.employeeId)) &&
    admins.some((admin) => admin.employeeId === owner && admin.role === 'OWNER') &&
    (!ownerLimit || Number(ownerLimit) >= admins.filter((admin) => admin.role === 'OWNER').length) &&
    (!adminLimit || Number(adminLimit) >= admins.length)
  const mutation = useMutation({
    retry: false,
    mutationFn: async () => {
      let current = workspace
      const remember = (next: WorkspaceDetailResponseDtoData) => {
        if (!next) throw new Error('Missing updated workspace')
        current = next
        setVersion(next.updatedAt)
        client.setQueryData(getWorkspaceGetQueryKey(workspace.id), { data: next })
      }
      const nextLimits = {
        ownerLimit: ownerLimit ? Number(ownerLimit) : null,
        adminLimit: adminLimit ? Number(adminLimit) : null
      }
      const increases: Omit<Parameters<typeof workspaceUpdate>[1], 'expectedUpdatedAt'> = {}
      const decreases: typeof increases = {}
      for (const key of ['ownerLimit', 'adminLimit'] as const) {
        if (nextLimits[key] === current[key]) continue
        // null removes a limit; introducing a finite limit is a reduction.
        if (nextLimits[key] === null || (current[key] !== null && nextLimits[key] > current[key]))
          increases[key] = nextLimits[key]
        else decreases[key] = nextLimits[key]
      }
      if (Object.keys(increases).length)
        remember((await workspaceUpdate(workspace.id, { ...increases, expectedUpdatedAt: current.updatedAt })).data)
      remember(
        (
          await workspaceAdminsSet(workspace.id, {
            admins,
            primaryOwnerEmployeeId: owner,
            expectedUpdatedAt: current.updatedAt
          })
        ).data
      )
      if (Object.keys(decreases).length)
        remember((await workspaceUpdate(workspace.id, { ...decreases, expectedUpdatedAt: current.updatedAt })).data)
    },
    ...feedback
  })
  return (
    <ItFormDialog
      wide
      title={t('editAdmins')}
      pending={mutation.isPending}
      submitDisabled={!valid}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        if (valid && !mutation.isPending) mutation.mutate()
      }}
    >
      <p className='text-sm text-muted-foreground'>{t('adminsHint')}</p>
      {changed && (
        <div role='status'>
          <p>{t('remoteChanged')}</p>
          <button
            type='button'
            className={itButtonClass}
            onClick={() => {
              setAdmins(workspace.admins.map(({ employeeId, role }) => ({ employeeId, role })))
              setOwner(workspace.primaryOwner?.employeeId ?? '')
              setOwnerLimit(workspace.ownerLimit?.toString() ?? '')
              setAdminLimit(workspace.adminLimit?.toString() ?? '')
              setVersion(workspace.updatedAt)
            }}
          >
            {t('reload')}
          </button>
        </div>
      )}
      <div className='grid gap-4 sm:grid-cols-2'>
        <ItField label={t('ownerLimit')}>
          <input
            type='number'
            min={1}
            max={1000}
            value={ownerLimit}
            onChange={(e) => setOwnerLimit(e.target.value)}
            className={itInputClass}
          />
        </ItField>
        <ItField label={t('adminLimit')}>
          <input
            type='number'
            min={2}
            max={1000}
            value={adminLimit}
            onChange={(e) => setAdminLimit(e.target.value)}
            className={itInputClass}
          />
        </ItField>
      </div>
      <ItQueryState query={candidates}>
        <div className='space-y-2'>
          {candidates.data?.map((candidate) => {
            const selected = admins.find((admin) => admin.employeeId === candidate.employeeId)
            return (
              <div key={candidate.employeeId} className='flex flex-wrap items-center gap-3'>
                <label className='flex min-h-11 flex-1 items-center gap-2'>
                  <input
                    type='checkbox'
                    checked={!!selected}
                    disabled={mutation.isPending}
                    onChange={(e) =>
                      setAdmins((previous) =>
                        e.target.checked
                          ? [...previous, { employeeId: candidate.employeeId, role: 'ADMIN' }]
                          : previous.filter((admin) => admin.employeeId !== candidate.employeeId)
                      )
                    }
                  />
                  {candidate.fullName}
                </label>
                {selected && (
                  <ItChoiceSelect
                    label={candidate.fullName + ' · ' + t('admins')}
                    value={selected.role}
                    disabled={mutation.isPending}
                    options={(['OWNER', 'ADMIN'] as const).map((value) => ({ value, label: t(`role.${value}`) }))}
                    onChange={(value) => {
                      const role = value === 'OWNER' ? 'OWNER' : 'ADMIN'
                      setAdmins((previous) =>
                        previous.map((admin) =>
                          admin.employeeId === candidate.employeeId ? { ...admin, role } : admin
                        )
                      )
                    }}
                  />
                )}
              </div>
            )
          })}
        </div>
      </ItQueryState>
      <ItChoiceSelect
        label={t('owner')}
        required
        value={owner}
        options={admins
          .filter((admin) => admin.role === 'OWNER')
          .map((admin) => ({
            value: admin.employeeId,
            label:
              candidates.data?.find((candidate) => candidate.employeeId === admin.employeeId)?.fullName ??
              workspace.admins.find((candidate) => candidate.employeeId === admin.employeeId)?.name ??
              t('unknown')
          }))}
        onChange={setOwner}
      />
    </ItFormDialog>
  )
}
