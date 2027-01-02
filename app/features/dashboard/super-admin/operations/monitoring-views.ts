export const monitoringGroups = [
  { key: 'approvals', views: ['workflow', 'requestTiming', 'auditFlags'] },
  { key: 'licenses', views: ['workspaces', 'licenseLots', 'ghostSeats'] },
  { key: 'staffing', views: ['unplacedWork', 'deviceReturns', 'sla'] },
  { key: 'controls', views: ['roleRights', 'monitoringNotice', 'auditTrail'] }
] as const

export type MonitoringView = (typeof monitoringGroups)[number]['views'][number]

export function isMonitoringView(value: string | null): value is MonitoringView {
  return monitoringGroups.some(({ views }) => views.some((view) => view === value))
}
