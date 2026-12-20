import test from 'node:test'
import assert from 'node:assert/strict'
import { getTodayKey, todayISO } from '../shared/dates.ts'

test('getTodayKey defaults to Europe/Kyiv around midnight UTC', () => {
  const RealDate = Date
  const fixed = new RealDate('2026-12-19T23:30:00Z').getTime()

  class MockDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(fixed)
      else super(...args)
    }

    static now() {
      return fixed
    }
  }

  globalThis.Date = MockDate
  try {
    // 23:30 UTC on 19 Dec is 01:30 on 20 Dec in Kyiv (UTC+2 in winter).
    assert.equal(getTodayKey('Europe/Kyiv'), '2026-12-20')
    assert.equal(getTodayKey(), '2026-12-20')
    assert.equal(getTodayKey('UTC'), '2026-12-19')
    assert.equal(todayISO(), '2026-12-20')
  } finally {
    globalThis.Date = RealDate
  }
})
