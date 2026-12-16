import { is } from '@architect/is'

export const isHttpsUrl = is.string.refine(
  (value) => URL.parse(value)?.protocol === 'https:',
  'an HTTPS URL',
)
export const isId = is.string.matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
