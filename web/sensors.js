import { apply } from './home.js'
import { expire } from './energy.js'
export const kinds = {
  hot: 'Temperature above',
  cold: 'Temperature below',
  dim: 'Daylight below',
  occupied: 'Someone arrives',
  empty: 'Everyone leaves',
}
export const initial = { temperature: 24, daylight: 65, occupied: true }
function checked(v, min, max) {
  if (
    v == null ||
    String(v).trim() === '' ||
    !Number.isFinite(+v) ||
    +v < min ||
    +v > max
  )
    throw Error('Check temperature (−40 to 65) and daylight (0 to 100).')
  return +v
}
export function sensorRule({ kind, value, scene }, scenes) {
  if (!Object.hasOwn(kinds, kind) || !scenes.some((s) => s.name === scene))
    throw Error('Choose a listed condition and scene.')
  const threshold =
    kind === 'dim'
      ? checked(value, 0, 100)
      : ['hot', 'cold'].includes(kind)
        ? checked(value, -40, 65)
        : null
  return { scene, kind, threshold, enabled: true }
}
export function matches({ kind, threshold }, v) {
  switch (kind) {
    case 'hot':
      return v.temperature > threshold
    case 'cold':
      return v.temperature < threshold
    case 'dim':
      return v.daylight < threshold
    case 'occupied':
      return v.occupied
    case 'empty':
      return !v.occupied
    default:
      return false
  }
}
export function simulate(house, input, connected, now = Date.now()) {
  if (connected !== false) throw Error('Only available in the simulator.')
  if (typeof input.occupied !== 'boolean') throw Error('Choose occupancy.')
  const next = {
    temperature: checked(input.temperature, -40, 65),
    daylight: checked(input.daylight, 0, 100),
    occupied: input.occupied,
  }
  const events = []
  for (const r of house.conditions || []) {
    if (!r.enabled || matches(r, house.sensors || initial) || !matches(r, next))
      continue
    const scene = house.scenes.find((s) => s.name === r.scene)
    if (!scene) continue
    house.devices = apply(house.devices, scene.values)
    events.push(kinds[r.kind] + ' → ' + scene.name)
  }
  house.sensors = next
  for (const name of expire(house, now)) events.push('Auto-off · ' + name)
  return events
}
