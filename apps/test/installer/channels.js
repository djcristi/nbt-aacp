// SPDX-License-Identifier: GPL-3.0-only
// values read by the Test dashboard in the order of reader/files.cpp
const { sportChannels } = require('#nbt/sport-channels');

module.exports = sportChannels(
  ['battery_voltage', 'coolant', 'oil_sensor', 'boost_abs', 'ambient'],
  { '12': '' }
);
