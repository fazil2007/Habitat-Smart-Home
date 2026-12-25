# Habitat · Smart Home

Control rooms, save scenes and schedule lights and fans.

[Version 3 demo and expected output](UPGRADE.md)

## Start in VS Code

1. Extract the whole project. Open this folder in VS Code.
2. Install Node.js 24 LTS if needed ([Node.js](https://nodejs.org/)). Use a recent Chrome or Edge browser.
3. In Terminal → New Terminal, run `node server.mjs` and open http://127.0.0.1:5310. On Windows you can also double-click `Start-Windows.cmd`.
4. Run `node --test test.mjs` to run the automated tests. Stop the server with Ctrl+C.

All required runtime files for the default mode are bundled. No npm install is needed. The local server binds only to this computer. Do not serve the project root with a generic web server.

## Version 3.0

Create simulator rules for temperature, daylight or occupancy. Test a scene without connecting a physical device.

Set a threshold, then edit the simulated readings. A rule runs only when its condition changes from false to true. The last scene wins simultaneous triggers. Removing a scene clears linked rules. Sensor automation is disabled in real-device mode.

Use the moon or sun button to change the theme.

## Version 2 features

Set a one-time auto-off timer for a simulated device. Compare the current settings with your saved scenes using adjustable watts, usage hours and price per kWh. Both features stay in simulator mode.

The estimate assumes power changes linearly with the selected level for a fixed number of daily hours. The default values are illustrative. There is no metering. Auto-off deadlines persist on this browser and overdue ones are processed when you return. Repeating scene schedules still require the page to be active.

## Try it

Choose a room, switch a device on, and adjust the slider. Save the current settings as a new scene. Select the scene to reapply it.
Set a timer for the next minute. Keep the page open and active, then check Activity. Timers use local time and only affect simulated devices.
For physical lights and fans, use the downloadable project with a configured Home Assistant server. It asks before sending real commands.

## Run the simulator

Six devices, three scenes and a daily or weekday scheduler run in your browser. State and the last 25 activity records persist on the device. Timers run on an open, active page. Missed minutes are not replayed. The simulator cannot operate physical devices.

## Optional real devices

Use your own Home Assistant instance and devices you are authorised to control. Use ordinary test lamps and fans only. The server is designed for localhost. Do not expose it over the internet.

1. Copy `devices.example.json` to `devices.json` and replace the IDs with your own light or fan entity IDs. Use `levels: false` for binary devices.
2. Create a Home Assistant access token for an account with appropriate permissions. Store HA_URL and HA_TOKEN in a private .env file in this project. Use an HTTPS URL you trust and never commit the token. Start with `node --env-file=.env server.mjs`.
3. Choose Connect home. The server reads the allowlisted entities. Each action requires confirmation. Refresh after a change or partial error. Multi-device actions are sequential, so a failure can leave a scene partly applied.
4. Disconnect to return to the simulator. Live scenes are session-only. Schedule real devices in Home Assistant. No automation is installed there by this project.

The [Home Assistant REST API](https://developers.home-assistant.io/docs/api/rest/) integration reads entity state and sends only light or fan turn-on and turn-off actions. Tests use a mock transport and never contact physical equipment.


## Code map

- `web/index.html` and `web/app.js` contain the interface. The other JavaScript modules contain the reusable algorithms.
- `web/base.css` and `web/app.css` control the responsive layout.
- `server.mjs` serves only the web directory and routes API calls to `backend.mjs`.
- `test.mjs` exercises the main logic and checks file serving.

The icons are from [Lucide](https://lucide.dev/). See `Lucide-LICENSE.txt`. This is an educational application. Review privacy, reliability and access controls before adapting it to production.
