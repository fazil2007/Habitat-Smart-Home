# Habitat 3.0

Create simulator rules for temperature, daylight or occupancy. Test a scene without connecting a physical device.

Set a threshold, then edit the simulated readings. A rule runs only when its condition changes from false to true. The last scene wins simultaneous triggers. Removing a scene clears linked rules. Sensor automation is disabled in real-device mode.

## Demo in VS Code

Open this folder with Node.js 24 installed. Press F5 or run `node server.mjs`.

With the default occupied home, add a rule for Everyone leaves and choose All off. Update sensors to Empty, then save the same readings again.

**Expected result**

The first change turns off the simulated devices. Activity records the scene once. Changing the home back to Occupied prepares the rule to run again.

## Verification

Run `node --test test.mjs` in this folder. Tests use temporary or sample records.
