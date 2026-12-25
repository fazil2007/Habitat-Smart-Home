import { readFileSync, existsSync } from 'node:fs'
import { buildBridge } from './bridge.mjs'
export async function handle(request) {
  const config = new URL('./devices.json', import.meta.url)
  if (!existsSync(config) || !process.env.HA_URL || !process.env.HA_TOKEN)
    return Response.json(
      {
        error:
          'Configure devices.json, HA_URL and HA_TOKEN to enable the bridge.',
      },
      { status: 503 },
    )
  try {
    const bridge = buildBridge({
      devices: JSON.parse(readFileSync(config, 'utf8')),
      host: process.env.HA_URL,
      token: process.env.HA_TOKEN,
    })
    if (request.method === 'POST' && request.url.endsWith('/set')) {
      const body = await request.json()
      await bridge.set(body.values)
    } else if (request.method !== 'GET' || !request.url.endsWith('/state'))
      return Response.json({ error: 'Unsupported action' }, { status: 405 })
    return Response.json({ devices: await bridge.read() })
  } catch {
    return Response.json(
      {
        error:
          'Check the Home Assistant service and devices. Some actions may already have run. Refresh before retrying.',
      },
      { status: 502 },
    )
  }
}
