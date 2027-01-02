function isDate(value: string) {
  const date = new Date(value)
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value
}

// The API includes both endpoints and defaults to 30 days ending at "to".
export function validUsagePeriod(from: string, to: string, today: string) {
  if (!from) return !to || isDate(to)
  const end = to || today
  if (!isDate(from) || !isDate(end) || end < from) return false
  const anniversary = new Date(from)
  // UTC normalizes Feb 29 to Mar 1 next year. Feb 28 is then the last valid day.
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1)
  return Date.parse(end) < anniversary.valueOf()
}
