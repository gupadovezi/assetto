const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../public/media.js'), 'utf8');
const { validMediaPlacement, referencedMedia, mediaSource } = vm.runInNewContext(
  source + '\n({ validMediaPlacement, referencedMedia, mediaSource })', {},
);

test('media settings accept structured crops and focal points', () => {
  const media = { image_id: 'a'.repeat(32), x: 90, y: 0, fit: 'cover',
    crop: { x: 25, y: 18, width: 60, height: 70 }, ratio: '4/3' };
  assert.equal(validMediaPlacement(media), true);
  assert.equal(validMediaPlacement({ ...media, x: 101 }), false);
  assert.equal(validMediaPlacement({ ...media, crop: { ...media.crop, y: 31 } }), false);
  assert.equal(validMediaPlacement({ ...media, background: 'url(https://example.org/)' }), false);
  assert.equal(validMediaPlacement({ ...media, image_id: '../?x=html' }), false);
});

test('preview discovers both block assets and structured identity references', () => {
  const a = 'a'.repeat(32);
  const b = 'b'.repeat(32);
  assert.deepEqual(Array.from(referencedMedia({
    blocks: [{ image_id: a }, { image_id: 'external.svg' }],
    appearance: { favicon: { media: { image_id: b } }, body: {} },
  })), [a, b]);
  assert.equal(mediaSource(b, 'thumbnail'), '/api/cms/images/' + b + '?variant=thumbnail');
});
