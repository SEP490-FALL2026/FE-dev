import {
  Building2,
  CalendarRange,
  FileInput,
  FileText,
  Grid2X2,
  Landmark,
  Layers,
  LineChart,
  ReceiptText,
  ScrollText,
  Store
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { FINANCE_TAB_KEYS, type FinanceTabKey } from './enums'
export { FINANCE_TAB_KEYS, type FinanceTabKey }

export type FinanceAreaKey = 'budget' | 'catalog' | 'close' | 'overview' | 'planning' | 'spend' | 'policies'
export type FinanceTranslationKey =
  | 'overview'
  | 'costCenters'
  | 'budgets'
  | 'budgetCycles'
  | 'proposals'
  | 'versions'
  | 'spendBatches'
  | 'commitments'
  | 'requestMonitor'
  | 'purchaseInvoices'
  | 'invoiceDiscrepancies'
  | 'catalog'
  | 'periodClose'
  | 'budgetAdjustments'
  | 'seatCharges'
  | 'outOfProcess'
  | 'vendorTax'
  | 'budgetParameters'
  | 'policies'

export interface FinanceTab {
  key: FinanceTabKey
  icon: LucideIcon
  translationKey: FinanceTranslationKey
}
export interface FinanceArea {
  icon: LucideIcon
  key: FinanceAreaKey
  tabs: readonly FinanceTab[]
}

export const financeAreas: readonly FinanceArea[] = [
  { key: 'overview', icon: Grid2X2, tabs: [{ key: 'overview', icon: Grid2X2, translationKey: 'overview' }] },
  {
    key: 'budget',
    icon: Landmark,
    tabs: [
      { key: 'cost-centers', icon: Building2, translationKey: 'costCenters' },
      { key: 'budget-adjustments', icon: Landmark, translationKey: 'budgetAdjustments' },
      { key: 'seat-charges', icon: Layers, translationKey: 'seatCharges' },
      { key: 'budget-parameters', icon: Landmark, translationKey: 'budgetParameters' }
    ]
  },
  {
    key: 'planning',
    icon: LineChart,
    tabs: [
      { key: 'budget-cycles', icon: Landmark, translationKey: 'budgetCycles' },
      { key: 'annual-proposals', icon: FileInput, translationKey: 'proposals' },
      { key: 'budget-negotiation', icon: CalendarRange, translationKey: 'versions' }
    ]
  },
  {
    key: 'spend',
    icon: ReceiptText,
    tabs: [
      { key: 'spend-batches', icon: Layers, translationKey: 'spendBatches' },
      { key: 'commitments', icon: ReceiptText, translationKey: 'commitments' },
      { key: 'request-monitor', icon: Layers, translationKey: 'requestMonitor' },
      { key: 'purchase-invoices', icon: FileInput, translationKey: 'purchaseInvoices' },
      { key: 'invoice-discrepancies', icon: Layers, translationKey: 'invoiceDiscrepancies' },
      { key: 'out-of-process', icon: ReceiptText, translationKey: 'outOfProcess' }
    ]
  },
  {
    key: 'catalog',
    icon: Store,
    tabs: [
      { key: 'saas-cost', icon: Store, translationKey: 'catalog' },
      { key: 'vendor-tax', icon: Store, translationKey: 'vendorTax' }
    ]
  },
  {
    key: 'close',
    icon: FileText,
    tabs: [{ key: 'period-close', icon: CalendarRange, translationKey: 'periodClose' }]
  },
  {
    key: 'policies',
    icon: ScrollText,
    tabs: [{ key: 'policies', icon: ScrollText, translationKey: 'policies' }]
  }
]

export const areaTabs = (area: FinanceArea) => area.tabs
export function financeAreaOf(tab: FinanceTabKey): FinanceArea {
  // Detail screens belong to the menu area of the list they open from.
  const menuTab =
    tab === 'version-history'
      ? 'budget-negotiation'
      : tab === 'commitment-release' || tab === 'commitment-detail'
        ? 'commitments'
        : tab
  return financeAreas.find((area) => area.tabs.some((item) => item.key === menuTab)) ?? financeAreas[0]
}
export function isValidFinanceTab(value: string | null): value is FinanceTabKey {
  return value !== null && (FINANCE_TAB_KEYS as readonly string[]).includes(value)
}
