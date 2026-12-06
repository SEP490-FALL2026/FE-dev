export const operationPresentation = {
  requester: 'Requester',
  controlledWaits: 'Steps waiting for a valid holder',
  waitingReason: 'Waiting reason',
  alertedAt: 'Alerted',
  waitingReasons: {
    NO_SPENDING_APPROVER: 'No spending approver',
    NO_DEPARTMENT_HEAD: 'No department head',
    SPENDING_APPROVER_IS_PARTY: 'Spending approver is involved in the request',
    NO_IT_ADMIN_IN_CHARGE: 'No responsible IT Admin'
  },
  configurationHints: {
    CONFIGURE_SPENDING_APPROVER: 'Configure spending approver',
    ASSIGN_DEPARTMENT_HEAD: 'Assign department head',
    NAME_IT_ADMIN_IN_CHARGE: 'Assign responsible IT Admin'
  },
  createdAt: 'Created',
  dueAt: 'Due'
} as const
