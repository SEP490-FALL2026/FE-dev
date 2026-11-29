import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, fireEvent, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import type { DeviceDetailResponseDtoData } from '~/shared/api/generated/model/devices'

export const deviceRecord: NonNullable<DeviceDetailResponseDtoData> = {
  id: 'device-1',
  assetCode: 'LAP-26-0001',
  deviceType: 'LAP',
  assetCodeOrigin: 'GENERATED',
  serialNumber: null,
  hostname: 'laptop-1',
  os: 'Windows',
  custody: 'IN_STOCK',
  condition: 'USABLE',
  retirementKind: null,
  currentDepartment: null,
  holder: null,
  registrationId: null,
  registeredFrom: null,
  state: 'UNREGISTERED',
  collection: { state: 'UNREGISTERED', lastAcceptedAt: null },
  signatureRecorded: false,
  signatureMissing: false,
  retiredAt: null,
  acknowledgedFrom: null,
  latestAcknowledgement: null,
  latestSignatureRecord: null,
  lastEnd: null,
  retirementReason: null,
  conditionNote: null,
  voidedAt: null,
  voidReason: null,
  updatedAt: '2026-11-29T00:00:00Z',
  collectorInstalled: false,
  openReturnTask: null
}
export const managedDepartment = {
  id: 'managed-dept',
  name: 'Engineering',
  code: 'ENG',
  status: 'ACTIVE',
  itAdmin: { usable: true, employeeId: 'it-1' },
  itSubstitute: null
}
export const devicePage = (items: unknown[]) => ({
  data: { items, pagination: { page: 1, pageSize: 100, totalItems: items.length, totalPages: 1 } }
})
export function mountDevice(child: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return { client, ...render(<QueryClientProvider client={client}>{child}</QueryClientProvider>) }
}
export async function chooseDeviceHolder() {
  fireEvent.click(screen.getByRole('combobox', { name: 'Department' }))
  fireEvent.click(await screen.findByRole('option', { name: /Engineering/ }))
  fireEvent.click(screen.getByRole('combobox', { name: 'Device holder' }))
  fireEvent.click(await screen.findByRole('option', { name: /New holder/ }))
}
