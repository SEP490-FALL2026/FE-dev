import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { setAppLanguage } from '../i18n/i18n'
import { useWorkspaceFormat } from './use-workspace-format'

function CurrencyAmount() {
  const { formatCompactCurrency } = useWorkspaceFormat()
  return <output>{formatCompactCurrency(25_000_000)}</output>
}

describe('workspace currency formatting', () => {
  beforeEach(async () => {
    await setAppLanguage('en', false)
  })

  it.each([
    ['vi', '25.000.000 VND'],
    ['en', '25,000,000 VND']
  ] as const)('formats full VND in %s', async (language, expected) => {
    await setAppLanguage(language, false)
    render(<CurrencyAmount />)
    expect(screen.getByText(expected)).toBeVisible()
  })
})
