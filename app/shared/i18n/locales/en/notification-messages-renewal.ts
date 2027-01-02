export const renewalAndPolicyMessages = {
  SUBSCRIPTION_RENEWAL_ALERT: {
    title: 'Review seats for the next billing period',
    body: 'The subscription[ {{subscriptionId}}] is due on {{baseDate}}.[ {{milestoneDays}} days left.]',
    adjust:
      'The subscription[ {{subscriptionId}}] needs {{seatsNeeded}} seats from {{renewalOn}}[ (currently {{purchasedQuantity}})]. Contact the vendor and record the outcome before {{baseDate}}.',
    assign:
      'The subscription[ {{subscriptionId}}] has no active IT admin. Assign one to record the outcome before {{baseDate}}. The next period starts on {{renewalOn}} and needs {{seatsNeeded}} seats[ (currently {{purchasedQuantity}})].'
  },
  SUBSCRIPTION_RENEWAL_DATA_QUALITY: {
    title: 'Subscription is missing contract data',
    body: 'Subscription {{subscriptionId}} has no cancellation deadline or end date, so renewal reminders cannot be sent. Please complete the contract details.'
  },
  SUBSCRIPTION_RENEWAL_PROPOSED: {
    title: 'Subscription renewal proposal awaits your confirmation',
    body: 'IT Admin proposed to {{choice}} subscription {{subscriptionId}}. Please review and confirm.'
  },
  SUBSCRIPTION_RENEWAL_DECIDED: {
    title: 'Subscription renewal decided',
    body: 'The option to {{choice}} subscription {{subscriptionId}} was confirmed and will be carried out {{executionPoint}}.'
  },
  SUBSCRIPTION_RENEWAL_LATE: {
    title: 'Subscription renewal not carried out on time',
    body: '{{baseDate}} has arrived but the renewal decision for subscription {{subscriptionId}} still has no outcome recorded with the vendor. Please carry it out and record the result.'
  },
  SUBSCRIPTION_AUTO_RENEWAL_INCIDENT: {
    title: 'Subscription may have auto-renewed unintentionally',
    body: '{{baseDate}} has passed and subscription {{subscriptionId}}, which renews automatically, has no decision. It may have renewed on its own. Please check with the vendor.'
  },
  SUBSCRIPTION_EXPIRY_MARKED: {
    title: 'Subscription marked to end',
    body: '{{baseDate}} has passed with no renewal decision for subscription {{subscriptionId}}, so it is marked to end on {{endDate}}. When endDate is null, drop "on {{endDate}}".'
  },
  SUBSCRIPTION_SEATS_INCREASED: {
    title: 'Seats added to a subscription',
    body: '{{changedByEmployeeId}} increased the seats of subscription {{subscriptionId}} from {{fromQuantity}} to {{toQuantity}}.'
  },
  PURCHASE_INVOICE_SUBMITTED: {
    title: 'An invoice awaits your confirmation',
    body: '"A purchase invoice for {{linkKind}}, service month {{servicePeriodMonth}}, is waiting for you to confirm the payment."'
  },
  PURCHASE_INVOICE_CONFIRMED: {
    title: 'Invoice confirmed',
    body: '"Finance confirmed the payment for your purchase invoice for {{linkKind}}, service month {{servicePeriodMonth}}."'
  },
  PURCHASE_INVOICE_RETURNED: {
    title: 'Invoice returned',
    body: '"Finance returned your purchase invoice for {{linkKind}}, service month {{servicePeriodMonth}}. Open it to read the reason, fix it and submit it again."'
  },
  DEPARTMENT_SOFTWARE_PROPOSED: {
    title: 'Software proposed for a department',
    body: '{{departmentId}} proposes adding {{applicationId}} (plan {{planId}}) to its software list. Please review it. When planId is null, drop "(plan {{planId}})".'
  },
  DEPARTMENT_SOFTWARE_PROPOSAL_DECIDED: {
    title: 'Software proposal decided',
    body: 'Your proposal to add {{applicationId}} to the software list of {{departmentId}} was {{decision}}. When rejected and reason is set, add "Reason: {{reason}}."'
  },
  DEPARTMENT_WITHOUT_HEAD: {
    title: 'Department has no head',
    body: '"Department {{departmentId}} has no head of department right now[; {{waitingCount}} requests are waiting]. Please appoint one."'
  },
  EMPLOYEE_PROFILE_CREATED: {
    title: 'New employee in the department',
    body: '{{employeeId}} has been added to {{departmentId}}. Please prepare the software access this employee needs.'
  },
  EMPLOYEE_PROFILE_UPDATED: {
    title: 'Employee profile updated',
    body: 'The official details in {{employeeId}}\'s profile were updated. Open the profile to see the new details. (When the recipient is employeeId: "Your profile\'s official details were just updated.")'
  },
  PERSONNEL_EVENT_RECORDED: {
    title: 'Personnel change',
    body: '{{employeeId}}: {{eventKind}}. (When the recipient is employeeId, replace "{{employeeId}}" with "You".)'
  },
  PERSONNEL_NOTICE_RECEIVED: {
    title: 'New personnel notice',
    body: 'The head of {{departmentId}} sent a notice: {{eventKind}} for {{employeeId}}. Please review and handle it.'
  },
  PERSONNEL_NOTICE_OVERDUE: {
    title: 'Personnel notice overdue',
    body: 'The "{{eventKind}}" notice for {{employeeId}} (sent by the head of {{departmentId}}) is past its due date and has not been handled.'
  },
  ROLE_HOLDER_LEAVING: {
    title: 'Key role holder is leaving',
    body: '{{employeeId}} holds the role {{roleFlag}} and leaves on {{effectiveOn}}. Someone needs to take over this role.'
  },
  VENDOR_ADMINS_BELOW_MINIMUM: {
    title: 'Plan is about to have no vendor admin',
    body: 'The last vendor-side admin of plan {{planId}} ({{applicationId}}) is leaving and nobody else administers it. Please arrange a new admin.'
  },
  IT_ADMIN_HANDOVER_PENDING: {
    title: 'An IT Admin is leaving; handover needed',
    body: 'IT Admin {{employeeId}} {{sourceKind}} from {{dueOn}} but still answers for subscriptions or applications. An IT Admin needs to take over.'
  },
  IT_ADMIN_HANDOVER_RECEIVED: {
    title: 'You received an IT Admin handover',
    body: 'Handover received[ from {{fromEmployeeId}}]: {{subscriptions}} subscriptions, {{applications}} applications[, {{workspaces}} workspaces][, {{licenseLots}} license lots].'
  },
  DEVICE_RETURN_OVERDUE: {
    title: 'Device return overdue',
    body: 'A company device return task is overdue[ (due {{dueOn}})]. Please follow up and record the return.'
  },
  DEVICE_RETURN_WAITING: {
    title: 'Device return waiting for handling',
    body: 'A device return task is waiting to be handled[ (due {{dueOn}})].'
  },
  DEPARTMENT_IT_SUBSTITUTE_APPOINTED: {
    title: 'Department IT Admin substitute appointed',
    body: 'An IT Admin substitute has been appointed for the department[ until {{endsOn}}].'
  },
  DEPARTMENT_IT_SUBSTITUTE_ENDED: {
    title: 'Department IT Admin substitute ended',
    body: 'The IT Admin substitute appointment for the department has ended.'
  },
  DEPARTMENT_IT_COVERAGE_MISSING: {
    title: 'Department has no active IT Admin coverage',
    body: 'The department currently has no working IT Admin assigned. Please appoint a substitute or reassign coverage.'
  },
  UNPLACED_WORK_WAITING: {
    title: 'Unplaced work waiting for IT Admin',
    body: 'Work for an unplaced employee is waiting for an IT Admin designation.'
  },
  UNPLACED_WORK_DESIGNATED: {
    title: 'IT Admin designated for unplaced work',
    body: 'An IT Admin has been designated to handle unplaced employee work.'
  },
  SAAS_ISSUE_AWAITING_ASSIGNEE: {
    title: 'SaaS issue awaiting assignee',
    body: 'A reported SaaS issue is waiting for an IT Admin assignee.'
  },
  POLICY_PUBLISHED: {
    title: 'New policy version in force',
    body: 'Policy {{policyCode}} now has version {{versionNumber}}. When requiresReacknowledgement is true: "You need to read and acknowledge it again." When false: "You do not need to acknowledge it again."'
  }
} as const
