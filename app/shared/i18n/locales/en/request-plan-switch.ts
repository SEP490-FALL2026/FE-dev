export const requestPlanSwitch = {
  newRequest: 'Create a replacement request',
  select: 'Plan to replace',
  selectPlaceholder: 'Select an existing plan',
  confirm: 'Confirm replacement and update preview',
  refresh: 'Reload replacement preview',
  confirmHint:
    'The new plan replaces {{name}}. Within the same subscription period, the switch happens in place when access is granted.',
  revocationUnderWay: 'Revocation of this plan is already in progress.',
  replaces: 'Replaces {{name}}',
  selectionUnavailable: 'The selected plan cannot be replaced right now. Reload the preview or select another plan.',
  detailOutcomes: {
    PENDING: 'The previous plan stays active until the new plan is granted.',
    IN_PLACE: 'Switched within the same subscription period. No separate revocation is needed.',
    REVOKE_AFTER_GRANT: 'Revocation of the old plan has been scheduled.',
    NOTHING_TO_REVOKE: 'The old access ended before the new plan was granted.',
    NOT_REVOKED: 'The old access requires manual review by IT.'
  },
  errors: {
    held: 'You already hold another paid plan of this application. Select the plan to replace.',
    open: 'Another plan of this application already has an open request.',
    invalid: 'The selected replacement source is no longer valid. Reload the preview.',
    busy: 'This access already has a renewal or replacement request in progress.',
    renewal: 'This access has an open plan replacement request. Complete or withdraw it before renewing.'
  },
  recovery: {
    submit: 'Review the request again to choose a current replacement source. Your entered information is kept.',
    draft:
      'Send a new request from the request form and choose the plan to replace. Delete this draft only after the new request is confirmed.',
    resubmit:
      'Withdraw this returned request, then create a new request and choose the plan to replace. This resubmit action cannot change the replacement source.'
  },
  withdrawAndNew: 'Withdraw and create a new request',
  withdrawHint:
    'The current request will be withdrawn. You can then choose the plan and replacement source in a new request.',
  confirmReplacement:
    'The new plan replaces {{name}}. The old plan will be revoked within 2 working days after the new plan is granted.',
  openRelated: 'Open the request blocking this switch',
  source: 'Plan to replace',
  hint: 'You already hold another plan for this application. Select the plan to replace. Its access will be revoked after the new plan is granted.',
  recheck: 'Check this item again after selecting the plan to replace.',
  paidThrough: 'Paid through {{date}}',
  revoking: 'This plan already has an open revocation task. Check the replacement eligibility before sending.',
  title: 'Plan change',
  previous: 'Current plan being replaced',
  requested: 'Requested plan',
  monthlyPrice: '{{amount}} per month before tax',
  budget: 'The budget check uses the full cost of the requested plan.',
  from: 'Replaces {{name}}',
  oldPrice: 'Previous monthly price',
  paidThroughLabel: 'Previous plan paid through',
  openRevocation: 'Open previous plan revocation',
  unknown: 'The plan change status is unavailable.',
  holdsOther: 'Select the plan you currently hold, then check this item again.',
  openRequest: 'Another request for a different plan of this application is still open. Complete or withdraw it first.',
  invalidSource: 'The selected access can no longer be replaced. Check the current plans and choose again.',
  busySource: 'The selected access has an open renewal or plan change. Finish or withdraw that request first.',
  renewalPending: 'This access has an open plan change and cannot be renewed yet.',
  sourceUnavailable: 'The selected plan cannot be replaced at this time. Check its current access and open requests.',
  resubmitNew:
    'This returned request cannot change its replacement source. Withdraw it and create a new plan change request.',
  outcomes: {
    PENDING: 'The previous plan stays active until the new plan is granted.',
    IN_PLACE: 'Switched within the same subscription period. No separate revocation is needed.',
    REVOKE_AFTER_GRANT: 'The previous plan is queued for revocation.',
    NOTHING_TO_REVOKE: 'The previous access has already ended.',
    NOT_REVOKED: 'The previous plan needs manual review before it can be revoked.'
  }
}
