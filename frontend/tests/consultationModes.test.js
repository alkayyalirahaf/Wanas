import test from 'node:test'
import assert from 'node:assert/strict'
import { getAvailableConsultationModes, getConsultationModeLabel } from '../src/components/specialists/consultationModes.js'

test('consultation choices respect specialist flags and legacy clinic defaults', () => {
  assert.deepEqual(getAvailableConsultationModes({}), ['clinic'])
  assert.deepEqual(getAvailableConsultationModes({ supportsClinic: true, supportsOnline: false }), ['clinic'])
  assert.deepEqual(getAvailableConsultationModes({ supportsClinic: false, supportsOnline: true }), ['online'])
  assert.deepEqual(getAvailableConsultationModes({ supportsClinic: true, supportsOnline: true }), ['clinic', 'online'])
  assert.deepEqual(getAvailableConsultationModes({ supportsClinic: false, supportsOnline: false }), [])
})

test('historical booking modes use consistent Arabic labels', () => {
  assert.equal(getConsultationModeLabel('clinic'), 'في العيادة')
  assert.equal(getConsultationModeLabel('online'), 'عبر الإنترنت')
  assert.equal(getConsultationModeLabel(undefined), 'في العيادة')
  assert.equal(getConsultationModeLabel('unknown'), 'غير محدد')
})
