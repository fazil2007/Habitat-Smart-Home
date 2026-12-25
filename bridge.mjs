export function validate(devices) {
  if (
    !Array.isArray(devices) ||
    !devices.length ||
    devices.length > 20 ||
    new Set(devices.map((x) => x.id)).size !== devices.length
  )
    throw Error('Check device list.')
  return devices.map((d) => {
    if (!/^(fan|light)\.[a-z0-9_]+$/.test(d.id) || !d.name || !d.room)
      throw Error('Only named lights and fans are supported.')
    return {
      id: d.id,
      type: d.id.split('.')[0],
      name: d.name,
      room: d.room,
      levels: d.levels !== false,
    }
  })
}
export function command(devices, v) {
  const d = devices.find((d) => d.id === v.id)
  if (
    !d ||
    typeof v.on !== 'boolean' ||
    !Number.isInteger(v.level) ||
    v.level < 1 ||
    v.level > 100
  )
    throw Error('Invalid device command')
  const data = { entity_id: d.id }
  if (d.levels && v.on)
    data[d.type === 'light' ? 'brightness_pct' : 'percentage'] = v.level
  return {
    path: '/api/services/' + d.type + '/' + (v.on ? 'turn_on' : 'turn_off'),
    data,
  }
}
export function buildBridge({ devices, host, token, send = fetch }) {
  const list = validate(devices),
    url = new URL(host)
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    !token
  )
    throw Error('Check Home Assistant configuration.')
  async function call(path, data) {
    const res = await send(url.origin + path, {
      method: data ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      redirect: 'error',
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(7000),
    })
    if (!res.ok) throw Error('Home Assistant rejected the request')
    return res.json()
  }
  return {
    async read() {
      return Promise.all(
        list.map(async (d) => {
          const r = await call('/api/states/' + d.id)
          const level =
            d.type === 'light'
              ? Math.round((r.attributes?.brightness ?? 255) / 2.55)
              : r.attributes?.percentage
          return {
            ...d,
            on: r.state === 'on',
            level: Math.max(1, Math.min(100, Math.round(level || 100))),
            offline: !['on', 'off'].includes(r.state),
          }
        }),
      )
    },
    async set(values) {
      if (
        !Array.isArray(values) ||
        !values.length ||
        values.length > list.length
      )
        throw Error('Check device count')
      const actions = values.map((v) => command(list, v))
      for (const a of actions) await call(a.path, a.data)
    },
  }
}
