import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DESKTOP_INFO, INFO } from '../src/infoContent.ts'
import { DESKTOP_PAGES, pageAt, PAGES } from '../src/pages.ts'

test('every info page opens from its own address', () => {
  for (const { id, path } of PAGES) {
    assert.equal(pageAt(path), id)
    assert.equal(pageAt(`${path}/`), id)
  }
  assert.equal(new Set(PAGES.map(page => page.path)).size, PAGES.length)
  for (const other of ['/', '', '/kati-allo', '/oroi/kati']) assert.equal(pageAt(other), null)
})

test('every info page has text, on the site and in the desktop app', () => {
  for (const { id } of PAGES) assert.ok(INFO[id].title && INFO[id].lead)
  for (const { id } of DESKTOP_PAGES) assert.ok({ ...INFO, ...DESKTOP_INFO }[id].sections.length)
})
