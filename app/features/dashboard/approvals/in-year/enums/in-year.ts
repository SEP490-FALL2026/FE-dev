import { AdjustmentListResponseDtoDataItemsItemKind } from '~/shared/api/generated/model/budget-adjustments/adjustmentListResponseDtoDataItemsItemKind'
import { BudgetAdjustmentListState } from '~/shared/api/generated/model/budget-adjustments/budgetAdjustmentListState'

export const adjustmentKind = AdjustmentListResponseDtoDataItemsItemKind
export const adjustmentState = BudgetAdjustmentListState
export type AdjustmentState = (typeof adjustmentState)[keyof typeof adjustmentState]

export const IN_YEAR_SECTIONS = ['adjustments', 'figures', 'periods', 'deadlines'] as const
export type InYearSection = (typeof IN_YEAR_SECTIONS)[number]
