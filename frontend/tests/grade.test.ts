import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { gradeSolution } from '../src/grade.ts'

const realFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = realFetch })

const respondWith = (status: number, body: string) => {
  globalThis.fetch = async () => new Response(body, { status })
}
const grade = () => gradeSolution('', 'ex_hello', 'code')

test('returns the results of a successful grading', async () => {
  const body = { passed: 1, total: 1, results: [{ index: 0, passed: true, output: 'a', expected: 'a' }] }
  respondWith(200, JSON.stringify(body))
  assert.deepEqual(await grade(), body)
})

test('rate limiting rejects with the message of the server', async () => {
  respondWith(429, JSON.stringify({ detail: 'Πολλές αιτήσεις.' }))
  await assert.rejects(grade(), { message: 'Πολλές αιτήσεις.' })
})

test('validation errors, whose detail is a list, reject with a generic message', async () => {
  respondWith(422, JSON.stringify({ detail: [{ msg: 'too long' }] }))
  await assert.rejects(grade(), /Ο έλεγχος δεν ολοκληρώθηκε/)
})

test('non-JSON and malformed answers reject instead of reaching the UI', async () => {
  respondWith(502, '<html>Bad gateway</html>')
  await assert.rejects(grade(), /Ο έλεγχος δεν ολοκληρώθηκε/)
  respondWith(200, '{}')
  await assert.rejects(grade(), /Ο έλεγχος δεν ολοκληρώθηκε/)
})

test('network failure rejects with a connection message', async () => {
  globalThis.fetch = async () => { throw new TypeError('fetch failed') }
  await assert.rejects(grade(), /Δεν υπάρχει σύνδεση/)
})
