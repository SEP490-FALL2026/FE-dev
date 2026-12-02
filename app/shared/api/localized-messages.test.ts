import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, expect, it } from 'vitest'
import { setAppLanguage } from '~/shared/i18n/i18n'
import { localizedErrorMessage, localizedSuccessMessage } from './localized-messages'

function failure(code: string, message: string, language?: string, raw = false) {
  const body = { success: false, error: { code, message } }
  return new AxiosError('Request failed', undefined, undefined, undefined, {
    config: { headers: new AxiosHeaders() },
    status: 422,
    statusText: 'Unprocessable Entity',
    headers: new AxiosHeaders(language ? { 'content-language': language } : {}),
    data: raw ? JSON.stringify(body) : body
  })
}

beforeEach(() => setAppLanguage('vi', false))

it('uses a translated BE error with its inserted details in the selected app language', async () => {
  expect(localizedErrorMessage(failure('ACCESS_REQUEST.TERM_REQUIRED', 'Vui lòng chọn thời gian dùng.', 'vi'))).toBe(
    'Vui lòng chọn thời gian dùng.'
  )
  await setAppLanguage('en', false)
  expect(localizedErrorMessage(failure('PARAMETER.VALUE_INVALID', 'Enter a value between 0 and 100.', 'en'))).toBe(
    'Enter a value between 0 and 100.'
  )
})

it('keeps the FE fallback for untranslated codes, old servers, missing text and a previous language', () => {
  expect(localizedErrorMessage(failure('BUDGET.OWN_VERSION', 'Internal developer text', 'vi'))).toBeUndefined()
  expect(localizedErrorMessage(failure('FUTURE.UNKNOWN', 'Internal developer text', 'vi'))).toBeUndefined()
  expect(localizedErrorMessage(failure('VALIDATION_ERROR', 'Old English error'))).toBeUndefined()
  expect(localizedErrorMessage(failure('VALIDATION_ERROR', 'English text', 'en'))).toBeUndefined()
  expect(localizedErrorMessage(failure('VALIDATION_ERROR', '  ', 'vi'))).toBeUndefined()
  expect(localizedErrorMessage(new Error('Secret developer details'))).toBeUndefined()
})

it('returns undefined without throwing when error.response.headers is undefined', () => {
  const error = new AxiosError('Request failed', undefined, undefined, undefined, {
    config: { headers: new AxiosHeaders() },
    status: 500,
    statusText: 'Internal Server Error',
    headers: undefined as unknown as AxiosHeaders,
    data: { success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Dịch vụ tạm thời không khả dụng.' } }
  })
  expect(() => localizedErrorMessage(error)).not.toThrow()
  expect(localizedErrorMessage(error)).toBeUndefined()
})

it('reads JSON errors from text downloads without exposing raw non-JSON content', () => {
  expect(localizedErrorMessage(failure('POLICY.NOT_PUBLISHED', 'Chính sách chưa được xuất bản.', 'vi', true))).toBe(
    'Chính sách chưa được xuất bản.'
  )
  const error = failure('VALIDATION_ERROR', 'Error', 'vi')
  if (error.response) error.response.data = '<html>Proxy error</html>'
  expect(localizedErrorMessage(error)).toBeUndefined()
})

it('prefers messageText and leaves nullable, absent and malformed envelopes to the caller fallback', () => {
  expect(localizedSuccessMessage({ success: true, message: 'KEY', messageText: 'Đã lưu.' })).toBe('Đã lưu.')
  for (const result of [null, undefined, {}, { messageText: null }, { messageText: '' }, { messageText: 123 }]) {
    expect(localizedSuccessMessage(result)).toBeUndefined()
  }
})
