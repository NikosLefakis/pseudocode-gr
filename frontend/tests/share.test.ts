import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_CODE } from '../src/files.ts'
import { isSharedLink, readShared, shareLink, TOO_LONG } from '../src/share.ts'

const hashOf = (link: string) => new URL(link).hash
const code = "ΠΡΟΓΡΑΜΜΑ Τ\nΑΡΧΗ\n  ΓΡΑΨΕ 'γειά 😀'\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ"

/** Σύνδεσμος με ό,τι περιεχόμενο θέλει κάποιος που δεν χρησιμοποιεί την εφαρμογή. */
async function forged(text: string) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return `#p=${Buffer.from(await new Response(stream).arrayBuffer()).toString('base64url')}`
}

test('a program comes out of its link as it went in', async () => {
  const link = await shareLink('https://example.org', { title: 'Το πρώτο μου', code })
  assert.match(link, /^https:\/\/example\.org\/#p=[\w-]+$/)
  assert.ok(isSharedLink(hashOf(link)))
  assert.deepEqual(await readShared(hashOf(link)), { title: 'Το πρώτο μου', code })
})

test('a program that does not fit says so', async () => {
  const noisy = Array.from({ length: 20_000 }, () => String.fromCharCode(33 + Math.floor(Math.random() * 90))).join('')
  await assert.rejects(shareLink('https://example.org', { title: 'x', code: noisy }), { message: TOO_LONG })
})

test('a broken or forged link gives nothing', async () => {
  const good = hashOf(await shareLink('https://example.org', { title: 'x', code }))
  for (const bad of ['#p=', '#p=%%%', good.slice(0, -9), await forged('{"title":"x"}'), await forged('["x",5]'), await forged('["x","\\u0000"]'),
    await forged(JSON.stringify(['x', 'α'.repeat(MAX_CODE + 1)])), await forged(' '.repeat(30_000_000))]) {
    assert.equal(await readShared(bad), null)
  }
  assert.equal(isSharedLink('#other'), false)
})

test('a long title is cut and cleaned', async () => {
  const shared = await readShared(await forged(JSON.stringify([`  α \n ${'β'.repeat(90)}`, 'x\r\ny'])))
  assert.equal(shared!.title.length, 40)
  assert.equal(shared!.code, 'x\ny')
})
