import axios from 'axios'

const errors = {
  'PLAN.REFERENCE_COMMITMENT_NOT_APPLICABLE': 'planReferenceCommitmentInvalid',
  'PLAN.KEY_BINDING_NOT_APPLICABLE': 'planKeyBindingInvalid',
  'LICENSE_KEY.MAX_ACTIVATIONS_NOT_RAISED': 'licenseKeyCapNotRaised',
  'LICENSE_KEY.STALE': 'licenseKeyStale',
  'DEVICE_ACTIVATION.PLAN_NOT_DEVICE_BOUND': 'activationPlanNotDeviceBound',
  'DEVICE_ACTIVATION.KEY_REQUIRED': 'activationKeyRequired',
  'DEVICE_ACTIVATION.KEY_NOT_ALLOWED': 'activationKeyNotAllowed',
  'DEVICE_ACTIVATION.ALREADY_ON_DEVICE': 'activationAlreadyOnDevice',
  'DEVICE_ACTIVATION.NOT_MOVABLE': 'activationNotMovable',
  'DEVICE_ACTIVATION.KEY_WITHDRAWN': 'activationKeyWithdrawn',
  'DEVICE_ACTIVATION.LOT_FULL': 'activationLotFull',
  'DEVICE.SAME_DEVICE': 'deviceSameDevice',
  'DEVICE.REPLACEMENT_NOT_IN_STOCK': 'deviceReplacementNotInStock',
  'DEVICE.VOID_REFUSED': 'deviceVoidRefused',
  'DEVICE.INITIALIZATION_CLOSED': 'deviceInitializationClosed',
  'DEVICE.HOLDER_UNPLACED': 'deviceHolderUnplaced',
  'DEVICE.SERIAL_TAKEN': 'deviceSerialTaken',
  'DEVICE.NOT_USABLE': 'deviceNotUsable',
  'DEVICE.AWAITING_RETURN': 'deviceAwaitingReturn',
  'DEVICE.STALE': 'deviceStale',
  'PROVISIONING_TASK.EVIDENCE_FILE_INVALID': 'evidenceInvalid',
  'PROVISIONING_TASK.EVIDENCE_FILE_INVALID.TOO_MANY': 'evidenceTooMany',
  'PROVISIONING_TASK.EVIDENCE_FILE_INVALID.DUPLICATE': 'evidenceDuplicate',
  'PROVISIONING_TASK.EVIDENCE_FILE_INVALID.NOT_FOUND': 'evidenceNotFound',
  'PROVISIONING_TASK.EVIDENCE_FILE_INVALID.PURPOSE_MISMATCH': 'evidencePurpose',
  'PROVISIONING_TASK.EVIDENCE_FILE_INVALID.ALREADY_ATTACHED': 'evidenceAttached',
  'PROVISIONING_TASK.EVIDENCE_FILE_INVALID.NOT_READY_TO_ATTACH': 'evidenceNotReady',
  'WORKSPACE.STALE': 'workspaceStale',
  'WORKSPACE.NAME_TAKEN': 'workspaceNameTaken',
  'WORKSPACE.ADMINS_TOO_FEW': 'workspaceAdminsInvalid',
  'WORKSPACE.ADMIN_NOT_IT_ADMIN': 'workspaceAdminsInvalid',
  'WORKSPACE.PRIMARY_OWNER_NOT_ADMIN': 'workspaceAdminsInvalid',
  'WORKSPACE.LIMIT_EXCEEDED': 'workspaceLimit',
  'SEAT_PURCHASE.STOCK_AVAILABLE': 'stockAvailable',
  'SEAT_PURCHASE.ITEM_NOT_PENDING': 'purchaseItemsChanged',
  'SEAT_PURCHASE.LINE_NOT_PURCHASABLE': 'purchaseLineUnavailable',
  'SEAT_PURCHASE.TIER_STEP_ONE_ITEM': 'purchaseSingleItem',
  'SEAT_LEDGER.BELOW_OCCUPANCY': 'belowOccupancy',
  'SEAT_LEDGER.EFFECTIVE_IN_CLOSED_MONTH': 'closedMonth',
  'SEAT_LEDGER.MID_TERM_REDUCTION_NOT_ALLOWED': 'reductionNotAllowed',
  'SEAT_LEDGER.REDUCTION_EXCEEDS_PURCHASE': 'reductionExceedsPurchase',
  'LICENSE_LOT.RESERVED_FOR_REQUEST': 'lotReserved',
  'LICENSE_LOT.CONTRACT_REASON_REQUIRED': 'lotContractReason',
  'LICENSE_LOT.PRICE_LOCKED': 'lotPriceLocked',
  'LICENSE_LOT.REQUEST_HAS_LOT': 'lotAlreadyExists',
  'LICENSE_LOT.REQUEST_REQUIRED': 'lotRequestRequired',
  'LICENSE_LOT.VENDOR_ADMINS_REQUIRED': 'subscriptionWorkspaceAdmins',
  'SUBSCRIPTION_RENEWAL.LINES_REQUIRED': 'renewalLinesRequired',
  'SUBSCRIPTION_RENEWAL.LINE_QUANTITY_NOT_TARGET': 'adjustmentChanged',
  'SUBSCRIPTION_LINE.APPLICATION_RETIRED': 'applicationRetired',
  'LICENSE_LOT.APPLICATION_RETIRED': 'applicationRetired',
  'SUBSCRIPTION.NOT_RESPONSIBLE': 'notResponsible',
  'SUBSCRIPTION_LINE.NOT_RESPONSIBLE': 'notResponsible',
  'SUBSCRIPTION_RENEWAL.NOT_RESPONSIBLE': 'notResponsible',
  'WORKSPACE.NOT_RESPONSIBLE': 'notResponsible',
  'LICENSE_LOT.NOT_RESPONSIBLE': 'notResponsible',
  'PURCHASE_INVOICE.NOT_RESPONSIBLE': 'notResponsible',
  'SEAT_PURCHASE.NOT_IN_CHARGE': 'notInCharge',
  'LICENSE_LOT.NOT_IN_CHARGE': 'notInCharge',
  'PROVISIONING.NOT_IN_CHARGE': 'notInCharge',
  'SAAS_ISSUE.NOT_IN_CHARGE': 'notInCharge',
  'ACCESS_REQUEST.ASSESSMENT_NOT_IN_CHARGE': 'notInCharge',
  'OFFBOARDING_CASE.NOT_IN_CHARGE': 'notInCharge',
  'GHOST_SEAT.NOT_IN_CHARGE': 'notInCharge',
  'DEPARTMENT_TRANSFER.NOT_IN_CHARGE': 'notInCharge',
  'DEPARTMENT_SOFTWARE.NOT_IN_CHARGE': 'notInCharge',
  'DEPARTMENT.OUT_OF_SCOPE': 'notInCharge',
  'DEVICE.NOT_IN_CHARGE': 'notInCharge',
  'DEVICE_RETURN_TASK.NOT_IN_CHARGE': 'notInCharge',
  'DEVICE_STOP_REQUEST.NOT_IN_CHARGE': 'notInCharge',
  'EMPLOYEE.NOT_STARTED': 'employeeNotStarted',
  'SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER': 'seatLedgerRequired',
  'SUBSCRIPTION.PRICE_ON_LINES': 'priceOnLines',
  'PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED': 'seatPurchaseRequired',
  'SUBSCRIPTION_LINE.STALE': 'conflict',
  'SUBSCRIPTION_LINE.CLOSED': 'conflict',
  'LICENSE_LOT.STALE': 'conflict',
  'PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED': 'conflict',
  'PURCHASE_INVOICE.LINE_ALREADY_INVOICED': 'invoiceLineInvoiced',
  'PURCHASE_INVOICE.INVALID_LINE_SELECTION': 'invoiceInvalidLines',
  'PURCHASE_INVOICE.ISSUED_IN_FUTURE': 'validation',
  'PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE': 'validation',
  'PURCHASE_INVOICE.LOT_ALREADY_INVOICED': 'conflict',
  'PROVISIONING.SUBSCRIPTION_PLAN_MISMATCH': 'validation',
  'SUBSCRIPTION.STALE': 'subscriptionStale',
  'SUBSCRIPTION.DUPLICATE_PLAN': 'subscriptionDuplicate',
  'SUBSCRIPTION.VENDOR_ADMINS_REQUIRED': 'subscriptionWorkspaceAdmins',
  'SUBSCRIPTION.WORKSPACE_REQUIRED': 'subscriptionWorkspaceRequired',
  'SUBSCRIPTION.K1_HAS_NO_SUBSCRIPTION': 'subscriptionK1HasNoSubscription',
  'SUBSCRIPTION.PERPETUAL_IS_LICENSE_LOT': 'subscriptionPerpetualIsLicenseLot',
  'SUBSCRIPTION.PRIMARY_RETIRED': 'subscriptionPrimaryRetired',
  'SUBSCRIPTION.K1_MONTHLY_ONLY': 'subscriptionK1Terms',
  'SUBSCRIPTION.BILLING_LONGER_THAN_COMMITMENT': 'subscriptionBillingTerm',
  'LICENSE_LOT.KEYS_EXCEED_LICENSES': 'lotKeysExceedLicenses',
  'LICENSE_KEY.INITIALIZATION_CLOSED': 'licenseKeyInitializationClosed',
  'CONTRACT.SUBSCRIPTION_NOT_K2': 'contractSubscriptionNotK2',
  'PROVISIONING.PLAN_BOUND_TO_DEVICE': 'planBoundToDevice',
  'ACCESS_REQUEST.PLAN_BOUND_TO_DEVICE': 'planBoundToDevice',
  'DEPARTMENT_TRANSFER.REVOCATION_NOT_DUE': 'transferRevocationNotDue',
  'DEPARTMENT_TRANSFER.NOTHING_TO_REVOKE': 'transferNothingToRevoke',
  'SUBSCRIPTION_RENEWAL.BEFORE_ADJUSTMENT_POINT': 'beforeAdjustment',
  'SUBSCRIPTION_RENEWAL.QUANTITY_NOT_SEATS_NEEDED': 'adjustmentChanged',
  'SUBSCRIPTION_RENEWAL.CANCEL_NOT_ALLOWED': 'cancelNotAllowed',
  'SUBSCRIPTION_RENEWAL.VENDOR_MINIMUM_EVIDENCE_REQUIRED': 'minimumEvidence',
  'SUBSCRIPTION_RENEWAL.NEXT_PERIOD_REQUIRED': 'nextPeriodRequired',
  'SUBSCRIPTION_RENEWAL.PERIOD_REFUSED': 'periodRefused',
  'SUBSCRIPTION_RENEWAL.NOT_RENEWABLE': 'notRenewable',
  'SUBSCRIPTION_RENEWAL.ALREADY_PROPOSED': 'renewalExists',
  'DEVICE_STOP_REQUEST.NOT_OPEN': 'stopNotOpen',
  'DEVICE_STOP_REQUEST.NOT_FOUND': 'missing',

  'PROVISIONING.K1_CHECKLIST_INCOMPLETE': 'k1ChecklistIncomplete',
  'PROVISIONING.PERSONAL_ACCOUNT': 'personalAccount',
  'PROVISIONING.K1_CHECKLIST_OUT_OF_ORDER': 'k1ChecklistOrder',
  'PROVISIONING.CONTRACT_ENDED': 'contractEnded',
  'PROVISIONING.SUBSCRIPTION_NEXT_PERIOD_SEATS': 'nextPeriodSeats',
  'POLICY.CHECKLIST_INCOMPLETE': 'policyChecklistIncomplete',
  'POLICY.CHECKLIST_HAS_NO': 'policyChecklistHasNo',
  'POLICY.VERSION_CHANGED': 'policyVersionChanged',
  'POLICY.NOT_IN_FORCE': 'policyVersionChanged',
  'APPLICATION.DUPLICATE': 'applicationDuplicate',
  'DEPARTMENT_SOFTWARE.ALREADY_LISTED': 'softwareAlreadyListed',
  'DEPARTMENT_SOFTWARE.OWN_PROPOSAL': 'ownProposal',
  'DEPARTMENT_SOFTWARE.NOT_IN_CATALOG': 'softwareNotInCatalog',
  'PURCHASE_INVOICE.NUMBER_TAKEN': 'invoiceNumberTaken',
  'SUBSCRIPTION.PRICE_NOT_VND': 'priceNotVnd',
  'PROVISIONING_TASK.NOT_CLAIMABLE': 'conflict',
  'PROVISIONING_TASK.NOT_IN_PROGRESS': 'conflict',
  'PROVISIONING_TASK.NOT_FAILED': 'conflict',
  'PROVISIONING_TASK.WITHDRAWAL_PENDING': 'conflict',
  'PROVISIONING.REQUEST_BOUNDARY_NOT_CHECKED': 'boundaryRequired',
  'PROVISIONING.SUBSCRIPTION_QUANTITY_UNKNOWN': 'quantityUnknown',
  'SEAT_TARGET.SUBSCRIPTION_DRAFT': 'subscriptionDraft',
  'LICENSE_ASSIGNMENT.SEAT_CAPACITY': 'noSeats',
  'PROVISIONING.PURCHASE_NOT_ALLOWED': 'purchaseRefused',
  'PROVISIONING.PURCHASE_REASON_REQUIRED': 'purchaseReasonRequired',
  'PROVISIONING.KEY_REQUIRED': 'keyRequired',
  'LICENSE_KEY.NOT_IN_STORE': 'keyUnavailable',
  'LICENSE_KEY.WITHDRAWN': 'keyUnavailable',
  'LICENSE_KEY.SUBSCRIPTION_MISMATCH': 'keyUnavailable',
  'REVOCATION.WITHDRAWAL_REASON_REQUIRED': 'keyWithdrawalReasonRequired',
  'REVOCATION.K1_CHECKLIST_INCOMPLETE': 'k1ChecklistIncomplete',
  'REVOCATION.K1_CHECKLIST_OUT_OF_ORDER': 'k1ChecklistOrder',
  'REVOCATION.COMPLETION_NOT_ALLOWED': 'completionNotAllowed',
  'OFFBOARDING_CASE.ACCOUNT_LOCK_FIRST': 'accountLockFirst',
  'OFFBOARDING_CASE.MAILBOX_LOCK_BEFORE_K1': 'mailboxLockBeforeK1',
  'OFFBOARDING_CASE.CASE_CLOSED': 'conflict',
  'OFFBOARDING_CASE.CONCURRENT_CHANGE': 'conflict',
  'IT_HANDOVER.NOT_YET_YOURS': 'handoverNotYetYours',
  'IT_HANDOVER.NOTHING_TO_HAND_OVER': 'handoverNothing',
  'IT_HANDOVER.SOURCE_CANCELLED': 'conflict',
  'IT_HANDOVER.SAME_PERSON': 'handoverSamePerson',
  'IT_HANDOVER.TARGET_NOT_IT_ADMIN': 'handoverTargetInvalid',
  'LICENSE_ASSIGNMENT.OVERLAP': 'conflict',
  'LICENSE_ASSIGNMENT.IDENTIFIER_IN_USE': 'identifierInUse',
  'SEAT_BASELINE_IMPORT.PREVIEW_OUTDATED': 'previewStale',
  'SEAT_BASELINE_IMPORT.PREVIEW_STALE': 'previewStale',
  'SEAT_BASELINE_IMPORT.EXPIRED': 'previewStale',
  'SAAS_ISSUE.INVALID_TRANSITION': 'conflict',
  'SAAS_ISSUE.CLOSED': 'conflict',
  'SAAS_ISSUE.SCOPE_FORBIDDEN': 'forbidden',
  'OFFBOARDING_CASE.ACCOUNT_LOCK_NOT_RECORDED': 'blockers',
  'OFFBOARDING_CASE.CASE_NOT_BLOCKED': 'accessNotBlocked',
  'OFFBOARDING_CASE.NOTHING_TO_REVOKE': 'nothingToRevoke',
  'SUBSCRIPTION_RENEWAL.EXCESS_SELECTION_INVALID': 'excessSelection',
  'SUBSCRIPTION_RENEWAL.EXCESS_NOT_REVOKED': 'excessNotRevoked',
  'SUBSCRIPTION_RENEWAL.PROPOSAL_STALE': 'proposalStale',
  'SUBSCRIPTION_RENEWAL.PROPOSER_IS_OWNER_HEAD': 'ownerHeadProposal',
  'OFFBOARDING_CASE.ASSIGNMENT_NOT_AVAILABLE': 'conflict'
} as const

export function getItError(error: unknown) {
  const response = axios.isAxiosError<{
    error?: { code?: string; requestId?: string; details?: { problem?: string; revocationTaskId?: string } }
  }>(error)
    ? error.response
    : undefined
  const code = response?.data?.error?.code ?? ''
  const problem = response?.data?.error?.details?.problem
  const revocationTaskId =
    typeof response?.data?.error?.details?.revocationTaskId === 'string'
      ? response.data.error.details.revocationTaskId
      : undefined
  const detailCode = code === 'PROVISIONING_TASK.EVIDENCE_FILE_INVALID' && problem ? `${code}.${problem}` : code
  let key:
    | (typeof errors)[keyof typeof errors]
    | 'unavailable'
    | 'forbidden'
    | 'missing'
    | 'validation'
    | 'rateLimit'
    | 'unknownOutcome' = 'unavailable'
  if (Object.hasOwn(errors, detailCode)) key = errors[detailCode as keyof typeof errors]
  else if (Object.hasOwn(errors, code)) key = errors[code as keyof typeof errors]
  else if (response?.status === 403) key = 'forbidden'
  else if (response?.status === 404) key = 'missing'
  else if (response?.status === 409) key = 'conflict'
  else if (response?.status === 422) key = 'validation'
  else if (response?.status === 429) key = 'rateLimit'
  else if (
    axios.isAxiosError(error) &&
    error.config?.method?.toUpperCase() !== 'GET' &&
    (!response || response.status >= 500)
  )
    key = 'unknownOutcome'
  return { key, code, requestId: response?.data?.error?.requestId, revocationTaskId }
}
