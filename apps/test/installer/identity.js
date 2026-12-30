// SPDX-License-Identifier: GPL-3.0-only
// identity checks for the Test dashboard payload
const { sportIdentity } = require('#nbt/sport-identity');
const paths = require('./paths');

const page = ['<pluginApps>', 'text="Test"', '</pluginApps>'];
const styles = {
  classic: {
    marks: ['<hmiState id="10"', '<imageIdModel id="40" imageId="55000"', '<image id="140" model="40">'],
    ranges: [[55000, 55000]],
  },
};
const validateIdentity = sportIdentity(paths, {
  label: 'a Test',
  etch: '234',
  page,
  menu: 'Test',
  styles,
});

module.exports = { validateIdentity };
