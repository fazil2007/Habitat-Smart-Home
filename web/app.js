import { kinds, initial, sensorRule, simulate, matches } from './sensors.js'
import {
  app,
  $,
  $$,
  html as h,
  icon,
  notice,
  read,
  save,
  api,
  dialog,
  onClick,
  formData,
  empty,
} from './ui.js'
import { estimate, expire, settings, scheduleOff } from './energy.js'
import { factory, apply, due, snapshot } from './home.js'
const local = !location.pathname.includes('/apps/')
let house = read('sim', factory()),
  real = false,
  room = 'All',
  busy = false
function note(s) {
  house.log = [
    { text: s, at: new Date().toLocaleString() },
    ...house.log,
  ].slice(0, 25)
}
function persist() {
  if (!real) save('sim', house)
  render()
}
const button = (op, id, title, cls = 'outline') =>
  `<button ${op === 'drop' ? 'aria-label="Remove scene"' : op === 'delete' ? 'aria-label="Delete timer"' : ''} class="mini ${cls}" data-do="${op}" data-val="${id}">${title}</button>`

function energyPanel() {
  const config = settings(house.energy),
    v = estimate(house.devices, config)
  const number = (x) => x.toLocaleString('en-IN', { maximumFractionDigits: 2 })
  return `<section class="panel stack energy"><div class="row between"><h2>Energy estimate</h2>${button('settings', '', 'Edit assumptions')}</div>
 <div class="cards"><div class="statbox"><small>Current settings</small><b>${number(v.watts)} W</b></div><div class="statbox"><small>30 days of use</small><b>${number(v.kwh)} kWh</b></div><div class="statbox"><small>Estimated cost</small><b>₹${number(v.cost)}</b></div></div>
 <small>All rooms · ${config.hours} h/day at ₹${config.rate}/kWh · ${config.light} W per light and ${config.fan} W per fan at full level. Assumes linear power and fixed settings.</small>
 <details><summary>Compare saved scenes</summary><div class="list">${
   house.scenes
     .map((s) => {
       const alt = estimate(apply(house.devices, s.values), config)
       return `<div class="row between"><b class="wrap">${h(s.name)}</b><span>${number(alt.watts)} W · ₹${number(alt.cost)} per 30 days</span></div>`
     })
     .join('') || '<p>Save a scene to compare it.</p>'
 }</div></details></section>`
}
function sensors() {
  const v = house.sensors || initial
  return `<section class="panel stack section3"><div class="row between"><h2>Sensor rules</h2><span class="tag">Simulator only</span></div><div class="row between"><strong>${v.temperature} °C · ${v.daylight}% daylight · ${v.occupied ? 'Occupied' : 'Empty'}</strong><div class="row">${button('sensorEdit', '', 'Update sensors')}${button('newRule', '', 'New rule', '')}</div></div>
<p>Rules run when a reading crosses the threshold or occupancy changes. If several match at once, the last matching scene wins.</p>
<div class="list">${(house.conditions || []).map((r, i) => `<div class="row"><div class="grow break3"><b>${kinds[r.kind]} ${r.threshold == null ? '' : r.threshold + (r.kind === 'dim' ? '%' : ' °C')} → ${h(r.scene)}</b><br><small>${!r.enabled ? 'Paused' : matches(r, v) ? 'Condition met · waiting for reset' : 'Ready'}</small></div>${button('pauseRule', i, r.enabled ? 'Pause' : 'Resume')}${button('removeRule', i, 'Delete', 'danger')}</div>`).join('') || '<small>Try turning everything off when everyone leaves.</small>'}</div></section>`
}
function render() {
  const { devices, scenes, rules, log } = house
  const rooms = ['All', ...new Set(devices.map((d) => d.room))]
  app.innerHTML = `<div class="top"><div><h1>My home</h1><p>${devices.filter((d) => d.on).length} of ${devices.length} devices on · ${rooms.length - 1} rooms</p></div><div class="row"><span class="tag">${icon(real ? 'wifi' : 'cpu')} ${real ? 'Live devices' : 'Simulator'}</span>${local ? button('switch', '', real ? 'Disconnect' : 'Connect home') : ''}${real ? button('fetch', '', 'Refresh') : ''}</div></div>
 <section class="panel stack scenes"><div class="row between"><h2>Scenes</h2>${button('save', '', icon('plus') + ' Save current')}</div><div class="row">${scenes.map((s, i) => `<div class="row scene">${button('scene', i, h(s.name), 'soft')}${button('drop', i, icon('x', 15), 'quiet')}</div>`).join('') || '<small>Save your current device settings as a scene.</small>'}</div></section>
 <nav class="row">${rooms.map((x, i) => button('room', i, h(x), room === x ? '' : 'outline')).join('')}</nav>
 <div class="cards">${devices.map((d, i) => (room !== 'All' && d.room !== room ? '' : `<article class="panel stack ${d.on ? 'active' : ''}"><div class="row between"><span class="device">${icon(d.type === 'light' ? 'lightbulb' : 'fan', 28)}</span><button class="switch" aria-pressed="${d.on}" aria-label="Toggle ${h(d.name)}" data-do="power" data-val="${i}" ${d.offline ? 'disabled' : ''}><span></span></button></div><div><h3>${h(d.name)}</h3><small>${h(d.room)} · ${d.offline ? 'Unavailable' : d.on ? 'On' : 'Off'}</small></div>${d.levels === false ? '<small>On / off only</small>' : `<label><span class="row between">${d.type === 'fan' ? 'Speed' : 'Brightness'} <output>${d.level}%</output></span><input data-device="${i}" type="range" min="1" max="100" value="${d.level}" ${!d.on || d.offline ? 'disabled' : ''}></label>`}${!real && d.on ? `<div class="row between line">${d.offAt ? `<small>Auto-off · ${new Date(d.offAt).toLocaleString()}</small>${button('cancelOff', i, 'Cancel', 'quiet')}` : button('autoOff', i, 'Set auto-off', 'outline')} </div>` : ''}</article>`)).join('')}</div>
 ${real ? '' : sensors() + energyPanel()}
 <div class="grid bottom"><section class="panel stack"><div class="row between"><h2>Schedules</h2>${real ? '' : button('schedule', '', icon('plus') + ' Add')}</div><small>${real ? 'Use Home Assistant to schedule real devices. Simulator timers are paused.' : 'Runs once per matching minute in this device’s local time while the dashboard is open and active.'}</small><div class="list">${rules.map((r, i) => `<div class="row"><div class="grow"><strong>${r.time} · ${h(r.scene)}</strong><p>${r.weekdays ? 'Weekdays' : 'Daily'}</p></div>${button('toggle', i, r.enabled ? 'On' : 'Paused', r.enabled ? 'soft' : 'outline')}${button('delete', i, icon('trash-2'), 'quiet')}</div>`).join('') || (real ? '' : empty('No timers yet', 'Schedule a saved scene.', 'clock'))}</div></section>
 <section class="panel stack"><h2>Activity</h2><div class="list scroll">${log.map((x) => `<div>${h(x.text)}<br><small>${h(x.at)}</small></div>`).join('') || '<small>Change a device to see its history.</small>'}</div></section></div>${real ? '' : button('reset', '', 'Restore simulator defaults', 'quiet')}`
  $$('[data-device]').forEach((el) => {
    el.oninput = () =>
      (el.parentNode.querySelector('output').textContent = el.value + '%')
    el.onchange = () => change(+el.dataset.device, +el.value)
  })
}
async function execute(values, msg) {
  if (busy) return
  if (real && !confirm('Send to real devices? ' + msg)) {
    render()
    return
  }
  busy = true
  try {
    house.devices = real
      ? (await api('set', { values })).devices
      : apply(house.devices, values)
    if (!real) expire(house, Date.now())
    note(msg)
    persist()
  } catch (e) {
    notice(e.message)
    render()
  } finally {
    busy = false
  }
}
function change(i, level) {
  const d = house.devices[i],
    on = level != null ? true : !d.on
  return execute(
    [{ id: d.id, on, level: level || d.level }],
    d.name + ' · ' + (level ? level + '%' : on ? 'On' : 'Off'),
  )
}
function ask(title, fields, ok) {
  const d = dialog(
    title,
    `<form class="stack">${fields}<small id="warning"></small><button>Save</button></form>`,
  )
  d.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    try {
      ok(formData(e.target))
      persist()
      d.close()
    } catch (x) {
      $('#warning').textContent = x.message
    }
  }
}
onClick({
  sensorEdit: () => {
    if (real || busy) return
    const v = house.sensors || initial
    ask(
      'Update simulated readings',
      `<label>Temperature (°C)<input required type="number" step="0.1" name="temperature" min="-40" max="65" value="${v.temperature}"></label><label>Daylight (%)<input required type="number" step="0.1" name="daylight" min="0" max="100" value="${v.daylight}"></label><label>Occupancy<select name="occupied"><option value="yes" ${v.occupied ? 'selected' : ''}>Occupied</option><option value="no" ${v.occupied ? '' : 'selected'}>Empty</option></select></label>`,
      (x) => {
        const events = simulate(
          house,
          { ...x, occupied: x.occupied === 'yes' },
          real,
        )
        note(
          'Sensors · ' +
            house.sensors.temperature +
            ' °C · ' +
            house.sensors.daylight +
            '% · ' +
            (house.sensors.occupied ? 'Occupied' : 'Empty'),
        )
        events.forEach(note)
      },
    )
  },
  newRule: () => {
    if (real || busy) return
    if (!house.scenes.length) return notice('Save a scene first.')
    ask(
      'New sensor rule',
      `<label>Condition<select id="condition" name="kind">${Object.entries(
        kinds,
      )
        .map(([k, title]) => `<option value="${k}">${title}</option>`)
        .join(
          '',
        )}</select></label><div id="valueHolder"><label>Threshold (°C or %)<input type="number" step="0.1" required name="value" value="30"></label></div><label>Run scene<select name="scene">${house.scenes.map((s) => `<option>${h(s.name)}</option>`).join('')}</select></label><small>Only future changes to simulated readings can run this scene.</small>`,
      (x) => {
        if (real) return
        house.conditions ??= []
        house.conditions.push(sensorRule(x, house.scenes))
        note('Added rule · ' + x.scene)
      },
    )
    $('#condition').onchange = (e) => {
      const off = ['occupied', 'empty'].includes(e.target.value)
      $('#valueHolder').hidden = off
      $('#valueHolder input').disabled = off
    }
  },
  pauseRule: (i) => {
    if (real || busy) return
    const r = house.conditions[i]
    r.enabled = !r.enabled
    persist()
  },
  removeRule: (i) => {
    if (real || busy) return
    if (confirm('Remove this sensor rule?')) {
      house.conditions.splice(+i, 1)
      persist()
    }
  },

  settings: () => {
    if (real) return
    const c = settings(house.energy)
    ask(
      'Energy assumptions',
      `<div class="grid">${[
        ['light', 'Light watts', 1000],
        ['fan', 'Fan watts', 2000],
        ['hours', 'Hours per day', 24],
        ['rate', 'INR per kWh', 1000],
      ]
        .map(
          ([k, label, max]) =>
            `<label>${label}<input required type="number" min="0" max="${max}" step="0.01" name="${k}" value="${c[k]}"></label>`,
        )
        .join(
          '',
        )}</div><small>Simulator estimate only. No meter is connected.</small>`,
      (x) => {
        house.energy = settings(x)
        note('Updated energy assumptions')
      },
    )
  },
  autoOff: (i) => {
    if (real) return
    ask(
      'Auto-off for ' + house.devices[i].name,
      '<label>Minutes from now<input name="minutes" type="number" required min="1" max="1440" step="1" value="30"></label><small>Applies to the simulator only. Overdue timers run when you return.</small>',
      (x) => {
        if (real) return
        scheduleOff(house.devices[i], +x.minutes)
        note('Auto-off set for ' + house.devices[i].name)
      },
    )
  },
  cancelOff: (i) => {
    if (real) return
    delete house.devices[i].offAt
    note('Cancelled auto-off for ' + house.devices[i].name)
    persist()
  },
  room: (i) => {
    room = ['All', ...new Set(house.devices.map((d) => d.room))][i]
    render()
  },
  power: (i) => change(i),
  scene: (i) =>
    execute(house.scenes[i].values, 'Scene · ' + house.scenes[i].name),
  save: () =>
    ask(
      'Save current settings',
      '<label>Scene name<input required name="name" maxlength="35"></label>',
      (x) => {
        const name = x.name.trim()
        if (!name || house.scenes.some((s) => s.name === name))
          throw Error('Choose a unique name.')
        house.scenes.push({ name, values: snapshot(house.devices) })
        note('Saved ' + name)
      },
    ),
  drop: (i) => {
    const name = house.scenes[i].name
    if (confirm('Remove this scene and any linked timers and sensor rules?')) {
      house.scenes.splice(+i, 1)
      house.conditions = (house.conditions || []).filter(
        (r) => r.scene !== name,
      )
      house.rules = house.rules.filter((r) => r.scene !== name)
      persist()
    }
  },
  schedule: () => {
    if (!house.scenes.length) return notice('Save a scene first.')
    ask(
      'New schedule',
      `<label>Scene<select name="scene">${house.scenes.map((s) => `<option>${h(s.name)}</option>`).join('')}</select></label><label>Time<input type="time" name="time" required></label><label class="row"><input type="checkbox" name="weekdays">Weekdays only</label>`,
      (r) =>
        house.rules.push({
          scene: r.scene,
          time: r.time,
          weekdays: !!r.weekdays,
          enabled: true,
        }),
    )
  },
  toggle: (i) => {
    const r = house.rules[i]
    r.enabled = !r.enabled
    persist()
  },
  delete: (i) => {
    house.rules.splice(+i, 1)
    persist()
  },
  reset: () => {
    if (
      confirm('Reset simulated devices, readings, rules, schedules and scenes?')
    ) {
      house = factory()
      room = 'All'
      persist()
    }
  },
  switch: async () => {
    if (busy) return
    if (real) {
      house = read('sim', factory())
      real = false
    } else {
      busy = true
      try {
        const { devices } = await api()
        house = { devices, rules: [], log: [], scenes: [] }
        real = true
      } finally {
        busy = false
      }
    }
    room = 'All'
    render()
    tick()
  },
  fetch: async () => {
    if (!real || busy) return
    busy = true
    try {
      house.devices = (await api()).devices
      render()
    } finally {
      busy = false
    }
  },
})
function tick() {
  if (real || busy) return
  const hits = due(house.rules)
  for (const r of hits) {
    const scene = house.scenes.find((s) => s.name === r.scene)
    if (scene) {
      house.devices = apply(house.devices, scene.values)
      note('Timer · ' + scene.name)
    }
  }
  const stopped = expire(house, Date.now())
  for (const name of stopped) note('Auto-off · ' + name)
  if (hits.length || stopped.length) persist()
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) tick()
})
render()
tick()
setInterval(tick, 5000)
