import { expect, it } from 'vitest'
import { validationIssues } from './validation-issues'

it('preserves nested paths and issue codes without taking any server display text', () => {
  expect(
    validationIssues({
      isAxiosError: true,
      response: {
        data: {
          error: {
            details: {
              issues: [
                { path: ['items', 1, 'termMonths'], code: 'too_big', message: 'internal text' },
                { path: 'homepageUrl', code: 'invalid_format' },
                null,
                { path: {} }
              ]
            }
          }
        }
      }
    })
  ).toEqual([
    { path: 'items.1.termMonths', code: 'too_big' },
    { path: 'homepageUrl', code: 'invalid_format' }
  ])
})

it('tolerates absent and malformed issue lists', () => {
  expect(validationIssues(null)).toEqual([])
  expect(validationIssues({ isAxiosError: true, response: { data: { error: { details: { issues: {} } } } } })).toEqual(
    []
  )
})
