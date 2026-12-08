const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '../public', name), 'utf8');
const { parseColor, hexToHsl, hslToHex, cssBackground, validAppearanceStyle, appearanceIcons } =
  vm.runInNewContext([
    read('appearance.js'), read('admin/color-picker.js'), read('appearance-icons.js'),
    '({ parseColor, hexToHsl, hslToHex, cssBackground, validAppearanceStyle, appearanceIcons })',
  ].join('\n'), { document: { documentElement: {} } });

test('color inputs preserve channel values and opacity', () => {
  assert.equal(parseColor('#1a2b'), '#11aa22bb');
  assert.equal(parseColor('rgb(25% 100% 0% / 50%)'), '#40ff0080');
  assert.equal(parseColor('rgba(19, 163, 201, .4)'), '#13a3c966');
  assert.equal(parseColor('rgb(300 0 0)'), null);
  assert.equal(hslToHex(...hexToHsl('#13a3c966')), '#13a3c966');
});

test('declarations accept only bounded values and ordered structured gradients', () => {
  const stops = [{ color: '#00aaff70', position: 12 }, { color: '#ffffffff', position: 85 }];
  const linear = { kind: 'linear', angle: 112, stops };
  assert.equal(cssBackground(linear), 'linear-gradient(112deg, #00aaff70 12%, #ffffffff 85%)');
  assert.equal(cssBackground({ ...linear, kind: 'radial' }),
    'radial-gradient(ellipse at center, #00aaff70 12%, #ffffffff 85%)');
  assert.equal(validAppearanceStyle({ padding: 24, background: linear, motion: 'off' }), true);
  assert.equal(validAppearanceStyle({ background: { ...linear, stops: [...stops].reverse() } }), false);
  assert.equal(validAppearanceStyle({ background: 'url(https://example.org/pixel)' }), false);
  assert.equal(validAppearanceStyle({ padding: '20px' }), false);
  assert.equal(validAppearanceStyle({ unknown: 'property' }), false);
  assert.equal(validAppearanceStyle({ icon: '<svg>' }), false);
});

test('the icon inventory uses static geometry with no executable attributes', () => {
  assert.equal(Object.keys(appearanceIcons).length, 80);
  for (const [, , geometry] of Object.values(appearanceIcons)) {
    assert.ok(geometry.length);
    for (const [tag, attributes] of geometry) {
      assert.match(tag, /^(path|rect|circle|ellipse|line|polyline|polygon)$/);
      assert.ok(Object.keys(attributes).every(name => !name.startsWith('on') && name !== 'href'));
    }
  }
});
