export function settings(data = {}) {
  const config = {
    light: Number(data.light ?? 10),
    fan: Number(data.fan ?? 60),
    hours: Number(data.hours ?? 5),
    rate: Number(data.rate ?? 7),
  }
  const bounds = { light: 1000, fan: 2000, hours: 24, rate: 1000 }
  for (const [k, v] of Object.entries(config))
    if (!Number.isFinite(v) || v < 0 || v > bounds[k])
      throw Error('Check watts, hours and price.')
  return config
}
export function estimate(devices, config = {}) {
  const c = settings(config)
  const watts = devices.reduce(
    (sum, d) => sum + (d.on ? (c[d.type] * d.level) / 100 : 0),
    0,
  )
  const kwh = (watts * c.hours * 30) / 1000
  return { watts, kwh, cost: kwh * c.rate }
}
export function expire(home, now) {
  const stopped = []
  for (const d of home.devices) {
    if (d.offAt && (!d.on || d.offAt <= now)) {
      if (d.on) {
        stopped.push(d.name)
        d.on = false
      }
      delete d.offAt
    }
  }
  return stopped
}
export function scheduleOff(device, minutes, now = Date.now()) {
  if (!device.on || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
    throw Error('Choose a powered device and 1–1440 whole minutes.')
  device.offAt = now + minutes * 60000
}
