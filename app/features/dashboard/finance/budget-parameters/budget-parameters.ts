import type { ParameterListResponseDtoDataItemsItem } from '~/shared/api/generated/model/operating-parameters'
import { ParameterListResponseDtoDataItemsItemGroup } from '~/shared/api/generated/model/operating-parameters'

export type BudgetParameter = ParameterListResponseDtoDataItemsItem

export function pickBudgetParameters(items: readonly BudgetParameter[] | undefined): BudgetParameter[] {
  // BE owns the available keys; retired ZBB parameters must not be fabricated by the UI.
  return (items ?? []).filter((item) => item.group === ParameterListResponseDtoDataItemsItemGroup.BUDGET)
}

/** Integer range of a parameter, or null when its domain is not a plain integer. */
export function intRange(parameter: BudgetParameter): { min: number; max: number } | null {
  return parameter.constraints.kind === 'int'
    ? { min: parameter.constraints.min, max: parameter.constraints.max }
    : null
}

export function isValidParameterValue(raw: string, range: { min: number; max: number }): boolean {
  if (!/^\d+$/.test(raw)) return false
  const value = Number(raw)
  return value >= range.min && value <= range.max
}

/**
 * The label and description of a parameter in the language of the screen. BE writes some of them in one language
 * and with short codes, so recognized Finance parameters have their own text; any other parameter
 * keeps what BE sends.
 */
export function parameterText(
  translate: (key: string, options: { defaultValue: string }) => string,
  parameter: BudgetParameter,
  field: 'label' | 'description'
): string {
  return translate(`parameters.items.${parameter.key}.${field}`, { defaultValue: parameter[field] })
}
