import assert from 'node:assert/strict'
import { expect, it } from 'vitest'
import { logger } from '~/lib/server/logger.ts'

it('preserves Error details and context in structured JSON logs', (): void => {
  const error = Object.assign(new Error('Snapshot not found'), { code: 'ENOENT' })
  const entry = logger.format.transform(
    {
      level: 'error',
      message: 'Unable to search the ECDA snapshot:',
      service: 'msf-swe',
      error,
    },
    logger.format.options,
  )

  assert.ok(typeof entry === 'object', 'Expected the logger to produce a log entry')
  expect(JSON.parse(String(entry[Symbol.for('message')]))).toMatchObject({
    level: 'error',
    message: 'Unable to search the ECDA snapshot:',
    service: 'msf-swe',
    error: { name: 'Error', message: 'Snapshot not found', stack: error.stack, code: 'ENOENT' },
  })
})
