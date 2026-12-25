export function factory() {
  const devices = [
    ['light.desk', 'Desk lamp', 'Study', true, 80],
    ['fan.study', 'Ceiling fan', 'Study', false, 50],
    ['light.lounge', 'Pendant light', 'Lounge', true, 60],
    ['fan.lounge', 'Tower fan', 'Lounge', false, 40],
    ['light.bed', 'Bedside lamp', 'Bedroom', false, 35],
    ['light.hall', 'Hall light', 'Entrance', true, 100],
  ].map(([id, name, room, on, level]) => ({
    id,
    name,
    room,
    on,
    level,
    type: id.split('.')[0],
  }))
  const scenes = [
    {
      name: 'Work session',
      values: devices.map((d) => ({
        id: d.id,
        on: d.room === 'Study',
        level: 80,
      })),
    },
    {
      name: 'Wind down',
      values: devices.map((d) => ({
        id: d.id,
        on: d.room === 'Bedroom',
        level: 25,
      })),
    },
    {
      name: 'All off',
      values: devices.map((d) => ({ id: d.id, on: false, level: d.level })),
    },
  ]
  return { devices, scenes, rules: [], log: [] }
}
export function apply(devices, values) {
  return devices.map((d) => {
    const v = values.find((x) => x.id === d.id)
    return v ? { ...d, on: v.on, level: v.level } : d
  })
}
export const snapshot = (devices) =>
  devices.map(({ id, on, level }) => ({ id, on, level }))
export function due(rules, d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  const day = [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join(
    '-',
  )
  const time = pad(d.getHours()) + ':' + pad(d.getMinutes())
  const hits = rules.filter(
    (r) =>
      r.enabled &&
      r.time === time &&
      r.last !== day &&
      (!r.weekdays || (d.getDay() > 0 && d.getDay() < 6)),
  )
  for (const r of hits) r.last = day
  return hits
}
