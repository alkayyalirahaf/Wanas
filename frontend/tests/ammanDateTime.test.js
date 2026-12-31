import test from 'node:test'
import assert from 'node:assert/strict'
import { earliestEndInput, fromAmmanInput, isPickerTimeAllowed } from '../src/utils/ammanDateTime.js'

test('today rejects past times and tomorrow permits 08:00', () => {
  const today = '2030-06-10'
  const minimum = '14:01'
  assert.equal(isPickerTimeAllowed('2030-06-09', '23:59', today, minimum), false)
  assert.equal(isPickerTimeAllowed(today, '08:00', today, minimum), false)
  assert.equal(isPickerTimeAllowed(today, '14:00', today, minimum), false)
  assert.equal(isPickerTimeAllowed(today, '14:01', today, minimum), true)
  assert.equal(isPickerTimeAllowed(today, '15:00', today, minimum), true)
  assert.equal(isPickerTimeAllowed('2030-06-11', '08:00', today, minimum), true)
})

test('end choices must follow start and the current minimum', () => {
  const earliest = '2030-06-10T14:01'
  const endMinimum = earliestEndInput('2030-06-11T08:00', earliest)
  assert.equal(endMinimum, '2030-06-11T08:01')
  const [date, time] = endMinimum.split('T')
  assert.equal(isPickerTimeAllowed(date, '07:59', date, time), false)
  assert.equal(isPickerTimeAllowed(date, '08:00', date, time), false)
  assert.equal(isPickerTimeAllowed(date, '08:01', date, time), true)
  assert.equal(earliestEndInput('2030-06-10T08:00', earliest), earliest)
  assert.equal(new Date(fromAmmanInput('2030-06-11T08:00')).toISOString(), '2030-06-11T05:00:00.000Z')
})
