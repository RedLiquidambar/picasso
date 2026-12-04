// SPDX-License-Identifier: MIT
// A file another program changed is never overwritten (save.ts, « outside
// edits »; backported from Bento #905).
//
// The file system here is a fake one that behaves like the awkward real ones:
// its modification time is rounded to 2 seconds, as FAT's is. A guard that
// compared against the clock would cry wolf on our own saves; one that
// compares against what the file system reports after our write does not.
//
// Every document text below is invented.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  FileChangedOnDiskError, adoptFileHandle, checkFileOnDisk, fileChangedOnDisk, keepMineOverDisk,
  noNul, onFileChangedOnDisk, readDiskVersion, writeUpdatedFile,
} from './save.ts'

/** A file on a disk with 2 s timestamps. `now` is the disk's clock. */
function fakeDisk(initial: string) {
  const disk = { text: initial, now: 10_000, mtime: 10_000, gone: false, writes: 0 }
  const touch = () => { disk.mtime = Math.floor(disk.now / 2000) * 2000 }
  const handle = {
    name: 'camp.picasso.html',
    async getFile() {
      if (disk.gone) throw new DOMException('gone', 'NotFoundError')
      const text = disk.text
      return { lastModified: disk.mtime, size: text.length, text: async () => text }
    },
    async createWritable() {
      let pending = ''
      return {
        async write(data: Blob) { pending = await data.text() },
        async close() { disk.text = pending; disk.writes += 1; touch() },
      }
    },
  }
  /** What another program does: a write the page did not make. */
  const outside = (text: string) => { disk.now += 3000; disk.text = text; touch() }
  return { disk, handle, outside }
}

/** adoptFileHandle takes its baseline in the background; wait for it. */
const adopted = async (handle: Parameters<typeof adoptFileHandle>[0]) => {
  adoptFileHandle(handle)
  await checkFileOnDisk()
}

test('our own saves never look like an outside edit, however the file system rounds time', async () => {
  const { disk, handle } = fakeDisk('v0')
  await adopted(handle)
  for (let i = 1; i <= 4; i++) {
    disk.now += 300 // sub-second saves land in the same 2 s bucket
    await writeUpdatedFile(`v${i}`)
    assert.equal(disk.text, `v${i}`)
  }
  assert.equal(fileChangedOnDisk(), false)
})

test('a file another program changed is not written, and the page is told once', async () => {
  const { disk, handle, outside } = fakeDisk('v0')
  await adopted(handle)
  await writeUpdatedFile('mine 1')
  const heard: string[] = []
  const stop = onFileChangedOnDisk((info) => heard.push(info.name))
  outside('theirs')
  await assert.rejects(writeUpdatedFile('mine 2'), FileChangedOnDiskError)
  assert.equal(disk.text, 'theirs', 'their edit is still there')
  assert.equal(fileChangedOnDisk(), true)
  // once refused, the handle stops writing without looking again
  const writes = disk.writes
  await assert.rejects(writeUpdatedFile('mine 3'), FileChangedOnDiskError)
  assert.equal(disk.writes, writes)
  assert.deepEqual(heard, ['camp.picasso.html'], 'one detection, one event')
  stop()
})

test('an outside edit that changes only a little is still seen', async () => {
  const { disk, handle, outside } = fakeDisk('abcd')
  await adopted(handle)
  outside('abcde')
  await assert.rejects(writeUpdatedFile('mine'), FileChangedOnDiskError)
  assert.equal(disk.text, 'abcde')
})

test('keeping mine overwrites once, on purpose, and tracking resumes', async () => {
  const { disk, handle, outside } = fakeDisk('v0')
  await adopted(handle)
  outside('theirs')
  await assert.rejects(writeUpdatedFile('mine'), FileChangedOnDiskError)
  await keepMineOverDisk()
  assert.equal(fileChangedOnDisk(), false)
  await writeUpdatedFile('mine')
  assert.equal(disk.text, 'mine')
  // and the next outside edit is caught again
  outside('theirs again')
  await assert.rejects(writeUpdatedFile('mine 2'), FileChangedOnDiskError)
})

test('loading the disk version hands back its text and takes that read as the baseline', async () => {
  const { disk, handle, outside } = fakeDisk('v0')
  await adopted(handle)
  outside('theirs')
  await assert.rejects(writeUpdatedFile('mine'), FileChangedOnDiskError)
  const version = await readDiskVersion()
  assert.equal(version.html, 'theirs')
  // refused until the page has actually loaded it
  await assert.rejects(writeUpdatedFile('mine'), FileChangedOnDiskError)
  version.accept()
  await writeUpdatedFile('mine on top of theirs')
  assert.equal(disk.text, 'mine on top of theirs')
})

test('a file that can no longer be read has changed too', async () => {
  const { disk, handle } = fakeDisk('v0')
  await adopted(handle)
  disk.gone = true
  await assert.rejects(checkFileOnDisk(), FileChangedOnDiskError)
  assert.equal(fileChangedOnDisk(), true)
})

test('a handle that reports no stamp is written unchecked, as before', async () => {
  const written: string[] = []
  const bare = {
    name: 'bare.picasso.html',
    async createWritable() {
      let pending = ''
      return { async write(d: Blob) { pending = await d.text() }, async close() { written.push(pending) } }
    },
  }
  await adopted(bare)
  await writeUpdatedFile('one')
  await writeUpdatedFile('two')
  assert.deepEqual(written, ['one', 'two'])
})

test('a new handle starts clean, whatever the last one left behind', async () => {
  const a = fakeDisk('a')
  await adopted(a.handle)
  a.outside('theirs')
  await assert.rejects(writeUpdatedFile('mine'), FileChangedOnDiskError)
  const b = fakeDisk('b')
  await adopted(b.handle)
  assert.equal(fileChangedOnDisk(), false)
  await writeUpdatedFile('b2')
  assert.equal(b.disk.text, 'b2')
})

test('a raw NUL never reaches the text a save writes outside the data block', () => {
  assert.equal(noNul('Camp\u0000 d’été'), 'Camp� d’été')
  assert.equal(noNul('rien à dire'), 'rien à dire')
})
