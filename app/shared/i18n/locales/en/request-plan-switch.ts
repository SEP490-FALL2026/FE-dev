export const requestPlanSwitch = {
  title: 'Plan replacement',
  newRequest: 'Create a replacement request',
  select: 'Plan to replace',
  selectPlaceholder: 'Select an existing plan',
  confirm: 'Confirm replacement and update preview',
  refresh: 'Reload replacement preview',
  confirmHint:
    'The new plan replaces {{name}}. IT will revoke the old plan within 2 working days after the new access is granted.',
  paidThrough: 'The old plan is prepaid through {{date}}. This does not provide a refund.',
  revocationUnderWay: 'Revocation of this plan is already in progress.',
  sourceUnavailable: 'The selected plan cannot be replaced right now. Reload the preview or select another plan.',
  replaces: 'Replaces {{name}}',
  monthlyPrice: 'Old plan: {{amount}} / month',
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
  outcomes: {
    REVOKE_AFTER_GRANT: 'Revocation of the old plan has been scheduled.',
    NOTHING_TO_REVOKE: 'The old access ended before the new plan was granted.',
    NOT_REVOKED: 'The old access requires manual review by IT.'
  }
} as const
