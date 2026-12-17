import { afterEach, expect, test, vi } from 'vitest'

import { planPublication } from './planPublication'

const ARCHIVE = new TextEncoder().encode('current')
const SITE = 'https://example.org/site'

afterEach(() => {
  vi.unstubAllGlobals()
})

test.each(['workflow_dispatch', 'push'])('%s bypasses the comparison', async (event) => {
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  expect((await planPublication(ARCHIVE, event, undefined)).publish).toBe(true)
  expect(request).not.toHaveBeenCalled()
})

test.each([
  [200, 'current', false],
  [200, 'previous', true],
  [404, 'missing', true],
] as const)(
  'scheduled check compares against HTTP %i with %s content',
  async (status, body, publish) => {
    const request = vi.fn().mockResolvedValue(new Response(body, { status }))
    vi.stubGlobal('fetch', request)
    const result = await planPublication(ARCHIVE, 'schedule', SITE)
    expect(request).toHaveBeenCalledWith(new URL(SITE + '/dev/agents.zip'), expect.anything())
    expect(result.publish).toBe(publish)
    expect(result.digest).toMatch(/^[a-f0-9]{64}$/)
  },
)

test('a temporary Pages outage stops the scheduled build', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))
  await expect(planPublication(ARCHIVE, 'schedule', SITE)).rejects.toThrow('HTTP 503')
})
