import { fireEvent, render, screen } from '@testing-library/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { ItDetailDialog } from './it-detail-dialog'

beforeEach(() => setAppLanguage('en', false))
const labels = { ledger: 'Seat ledger', search: 'Ledger search' }

function FocusedContent() {
  const input = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => input.current?.focus(), [])
  return <input ref={input} aria-label={labels.search} />
}

it.each(['Escape', 'Close'])(
  'returns focus to the explicit opener after %s, even if content took focus on mount',
  (method) => {
    function Ledger() {
      const [open, setOpen] = useState(false)
      const trigger = useRef<HTMLButtonElement>(null)
      return (
        <>
          <button ref={trigger} onClick={() => setOpen(true)}>
            {labels.ledger}
          </button>
          {open && (
            <ItDetailDialog title={labels.ledger} returnFocusRef={trigger} onClose={() => setOpen(false)}>
              <FocusedContent />
            </ItDetailDialog>
          )}
        </>
      )
    }
    const { container } = render(<Ledger />)
    const opener = screen.getByRole('button', { name: 'Seat ledger' })
    opener.focus()
    fireEvent.click(opener)
    expect(container).toHaveAttribute('inert')
    const dialog = screen.getByRole('dialog')
    if (method === 'Escape') fireEvent.keyDown(dialog, { key: 'Escape' })
    else fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(container).not.toHaveAttribute('inert')
    expect(opener).toHaveFocus()
  }
)
