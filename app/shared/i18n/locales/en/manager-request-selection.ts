export const managerNeedSelection = {
  selectPage: 'Select requests on this page',
  selected: '{{count}} selected',
  clear: 'Clear selection',
  open: 'Review selected requests',
  select: 'Select {{name}} requested by {{person}}',
  title: 'Review {{count}} requests',
  title_one: 'Review {{count}} request',
  title_other: 'Review {{count}} requests',
  hint: 'The checklist and decision apply to every selected request. Group requests apply the decision to all pending beneficiaries assigned to you.',
  commonDecision: 'Decision for the selected requests',
  saved: 'Finished processing selected requests'
} as const

export const managerGroupSoftware = {
  add: 'Add software',
  item: 'Software {{position}}',
  remove: 'Remove software {{position}}',
  removeButton: 'Remove',
  duplicate: 'This plan is already selected. Choose another plan or remove the duplicate.',
  sharedReason: 'One business reason applies to every software request for this group.',
  partial: '{{count}} requests have been sent. Continuing only sends the remaining software requests.',
  partial_one: '{{count}} request has been sent. Continuing only sends the remaining software requests.',
  partial_other: '{{count}} requests have been sent. Continuing only sends the remaining software requests.',
  continue: 'Continue with remaining software',
  another: 'Create another group request'
} as const
