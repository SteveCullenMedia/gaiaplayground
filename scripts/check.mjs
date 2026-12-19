// Verify the same binary data and decoder the browser will use. No network required.
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

const file = name => new URL('../dist/' + name, import.meta.url)
const text = name => readFile(file(name), 'utf8')
const app = await text('app.js')
const tiers = JSON.parse(app.match(/^const tiers=(\[.*\]);$/m)[1])
const hosts = JSON.parse(await text('hosts7.json'))
assert.equal(hosts.length, 3333)
assert.equal(hosts.reduce((sum, h) => sum + h.planets.length, 0), 4520)
for (const host of hosts) {
  assert.ok(host.d > 0 && host.d <= 2283 && host.p.length === 3 && host.p.every(Number.isFinite))
}
JSON.parse(await text('atlas.json'))
for (const name of ['index.html', 'style.css', 'light.jpg', 'count.jpg', 'low.jpg',
                   'sky.bin', 'Inter_400Regular.ttf', 'Inter_700Bold.ttf', 'OFL.txt']) {
  assert.ok((await stat(file(name))).size > 0, name)
}
for (let x = 0; x < 16; x++) for (let y = 0; y < 8; y++) {
  const tile = await readFile(file('tiles/' + x + '-' + y + '.webp'))
  assert.equal(tile.toString('ascii', 8, 12), 'WEBP')
}
for (let i = 0; i < 10; i++) {
  const { size } = await stat(file('fields/' + i + '.bin'))
  assert.ok(size > 0 && size % 20 === 0)
}
console.log('Checked 3,333 hosts, 4,520 planets, 128 tiles and 10 fields')
let decoded
const self = { postMessage: data => { decoded = data } }
runInNewContext(await text('decode.js'), { self, Blob, Response, DecompressionStream })
let total = 0, measured = 0
for (const tier of tiers) {
  for (const { path, n } of tier.parts) {
    const bytes = await readFile(file(path))
    decoded = null
    await self.onmessage({ data: [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), n, total] })
    assert.ok(decoded, 'Decode failed for ' + path)
    const [magic, rows, groups, start] = new Uint32Array(decoded, 0, 4)
    assert.equal(magic, 0x41594147)
    assert.equal(rows, n)
    assert.equal(start, total)
    assert.equal(decoded.byteLength, 16 + groups * 32 + n * 36)
    const attributes = new Uint16Array(decoded, 16 + groups * 32, n * 14)
    for (let i = 12; i < attributes.length; i += 14) if (attributes[i]) measured++
    total += n
  }
  assert.equal(total, tier.n)
  assert.equal(measured, tier.temp)
  console.log('Verified sample of', total, 'stars')
}
assert.equal(total, 15_000_000)
