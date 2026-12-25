import { makeServer } from './server.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
test('server serves the application and rejects private paths', async (t) => {
  const server = makeServer()
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port
  for (const f of ['/', '/app.js', '/ui.js', '/base.css', '/icons.svg']) {
    const r = await fetch(url + f)
    assert.equal(r.status, 200, f)
    assert.ok((await r.text()).length > 80)
  }
  assert.equal((await fetch(url + '/server.mjs')).status, 404)
  assert.equal((await fetch(url + '/.data/store.db')).status, 404)
  assert.equal(
    (await fetch(url + '/', { headers: { Origin: 'https://example.org' } }))
      .status,
    403,
  )
})

import { due, factory, apply, snapshot } from './web/home.js'
import { buildBridge, command, validate } from './bridge.mjs'
test('scene snapshots and power states', () => {
  const h = factory(),
    s = snapshot(h.devices)
  const off = apply(h.devices, h.scenes[2].values)
  assert.ok(off.every((d) => !d.on))
  assert.deepEqual(apply(off, s), h.devices)
})
test('weekday timers run just once', () => {
  const r = [{ time: '12:30', weekdays: true, enabled: true }],
    sat = new Date(2024, 0, 6, 12, 30),
    mon = new Date(2024, 0, 8, 12, 30)
  assert.equal(due(r, sat).length, 0)
  assert.equal(due(r, mon).length, 1)
  assert.equal(due(r, mon).length, 0)
})
test('bridge only permits declared lights and fans', () => {
  assert.throws(() => validate([{ id: 'switch.other', name: 'x', room: 'y' }]))
  assert.throws(() => command([], { id: 'light.a', on: true, level: 50 }))
})
test('mock bridge loads state and sends exact command', async () => {
  let calls = []
  const bridge = buildBridge({
    host: 'https://example.test',
    token: 'test',
    devices: [{ id: 'light.desk', room: 'Study', name: 'Lamp' }],
    send: async (url, opts) => {
      calls.push({ url, opts })
      return Response.json({ state: 'on', attributes: { brightness: 153 } })
    },
  })
  assert.equal((await bridge.read())[0].level, 60)
  await bridge.set([{ id: 'light.desk', level: 45, on: true }])
  assert.equal(calls[1].url, 'https://example.test/api/services/light/turn_on')
  assert.deepEqual(JSON.parse(calls[1].opts.body), {
    entity_id: 'light.desk',
    brightness_pct: 45,
  })
})

import { settings, expire, estimate, scheduleOff } from './web/energy.js'
test('scenario estimate uses power level, hours, rate and only powered devices', () => {
  const h = factory()
  const cfg = settings({ light: 10, hours: 5, rate: 8 })
  const e = estimate(h.devices, cfg)
  assert.equal(e.watts, 24)
  assert.equal(e.kwh, 3.6)
  assert.equal(e.cost, 28.8)
  assert.equal(estimate(apply(h.devices, h.scenes[2].values)).watts, 0)
  assert.throws(() => settings({ hours: 26 }))
})
test('simulated auto-off fires once and survives a reload', () => {
  const h = factory()
  scheduleOff(h.devices[0], 2, 1000)
  const again = JSON.parse(JSON.stringify(h))
  assert.deepEqual(expire(again, 120999), [])
  assert.deepEqual(expire(again, 121000), ['Desk lamp'])
  assert.ok(!again.devices[0].on)
  assert.deepEqual(expire(again, 125000), [])
  assert.throws(() => scheduleOff(again.devices[0], 10))
})
test('turning off manually clears pending timer', () => {
  const h = factory()
  scheduleOff(h.devices[0], 1, 500)
  h.devices[0].on = false
  expire(h, 510)
  assert.equal(h.devices[0].offAt, undefined)
})

import { readFileSync as readTheme } from 'node:fs'
test('version 3 theme controls and assets are included', () => {
  assert.match(readTheme('web/index.html', 'utf8'), /id="appearance"/)
  for (const name of ['sun', 'moon'])
    assert.ok(readTheme('web/icons.svg', 'utf8').includes('id="' + name + '"'))
  assert.match(readTheme('web/theme.css', 'utf8'), /html.night/)
})

import { sensorRule, simulate, initial } from './web/sensors.js'
test('strict temperature crossings run once, then reset', () => {
  const h = factory()
  h.conditions = [
    sensorRule({ kind: 'hot', value: 30, scene: 'All off' }, h.scenes),
  ]
  assert.equal(simulate(h, { ...initial, temperature: 30 }, false).length, 0)
  assert.equal(simulate(h, { ...initial, temperature: 31 }, false).length, 1)
  assert.ok(h.devices.every((d) => !d.on))
  assert.equal(simulate(h, { ...initial, temperature: 35 }, false).length, 0)
  simulate(h, initial, false)
  assert.equal(simulate(h, { ...initial, temperature: 31 }, false).length, 1)
})
test('simultaneous events have deterministic order and paused rules do not fire', () => {
  const h = factory()
  h.conditions = [
    sensorRule({ kind: 'empty', scene: 'All off' }, h.scenes),
    sensorRule({ kind: 'dim', value: 1, scene: 'Wind down' }, h.scenes),
  ]
  const reading = { ...initial, daylight: 0, occupied: false }
  assert.equal(simulate(h, reading, false).length, 2)
  assert.ok(h.devices.find((d) => d.room === 'Bedroom').on)
  simulate(h, initial, false)
  h.conditions[1].enabled = false
  assert.equal(simulate(h, reading, false).length, 1)
  assert.ok(h.devices.every((d) => !d.on))
})
test('real mode and out-of-range readings cannot update a simulator', () => {
  const h = factory(),
    old = structuredClone(h)
  assert.throws(() => simulate(h, initial, true))
  assert.throws(() => simulate(h, initial))
  assert.throws(() => simulate(h, { ...initial, daylight: 101 }, false))
  assert.throws(() =>
    sensorRule({ kind: 'cold', scene: 'All off', value: ' ' }, h.scenes),
  )
  assert.deepEqual(h, old)
})
