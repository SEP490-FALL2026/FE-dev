export const notificationMessagesW3 = {
  SUBSCRIPTION_SEATS_BOUGHT: {
    title: 'Additional seats purchased',
    body: 'A purchase of {{quantity}} additional seats was recorded for the subscription.'
  },
  SEAT_PURCHASE_INVOICE_OVERDUE: {
    title: 'Seat purchase invoice overdue',
    body: 'A seat purchase has passed its invoice due date ({{dueOn}}). Please submit the invoice.'
  },
  SEAT_LEDGER_VENDOR_RECORDED: {
    title: 'Vendor seat adjustment recorded',
    body: 'A vendor adjustment of {{delta}} seats was recorded for the subscription, effective {{effectiveOn}}.'
  },
  SUBSCRIPTION_PRICE_REVIEW: {
    title: 'Subscription monthly price review needed',
    body: 'An invoice differed due to exchange rate or card fees. Please review the monthly line price.'
  },
  IDLE_SEAT_COST_RATIO_HIGH: {
    title: 'Idle seat cost exceeds 10%',
    body: 'The idle seat cost in {{month}} was {{ratioPercent}}%, exceeding 10%.'
  },
  LICENSE_LOT_IDLE_COST_HIGH: {
    title: 'Idle license cost exceeds 10%',
    body: 'The idle license cost in {{month}} was {{ratioPercent}}%, exceeding 10%.'
  },
  WORKSPACE_ADMIN_NOT_WORKING: {
    title: 'Workspace administrator no longer working',
    body: 'A workspace administrator is no longer a working IT Admin. {{workingAdminCount}} working administrators remain.'
  },
  SUBSCRIPTION_SEATS_REDUCED: {
    title: 'Subscription seats reduced',
    body: 'The number of purchased seats on the subscription was reduced.'
  }
}
