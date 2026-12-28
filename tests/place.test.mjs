import test from 'node:test';
import assert from 'node:assert/strict';
import { splitQuery, isHouse, placeLabel, placeText, blur } from '../modules/place.js';
const park = { name: 'Exhibition Park', lat: 43.5494547, lon: -80.2623949, address: { house_number: '81', road: 'London Road West', city: 'Guelph', state: 'Ontario' } };
const house = { name: '', lat: 43.5512, lon: -80.2541, address: { house_number: '123', road: 'Woolwich Street', city: 'Guelph', state: 'Ontario' } };
test('中英混写时用英文查，中文留作补充', () => {
  assert.deepEqual(splitQuery('Exhibition Park 野餐区'), { q: 'Exhibition Park', note: '野餐区' });
  assert.deepEqual(splitQuery('我家后院'), { q: '我家后院', note: '' });
  assert.deepEqual(splitQuery('123 Woolwich St'), { q: '123 Woolwich St', note: '' });
});
test('地点文字', () => {
  assert.equal(placeText(park, '野餐区'), 'Exhibition Park 野餐区, 81 London Road West');
  assert.equal(placeText(house), '123 Woolwich St');
  assert.deepEqual(placeLabel(house), { title: '123 Woolwich St', sub: 'Guelph, Ontario' });
});
test('门牌地址可以藏起来：文字没有门牌号，位置只留两位小数', () => {
  assert.equal(isHouse(house), true); assert.equal(isHouse(park), false);
  assert.deepEqual(blur(house, house), { text: 'Woolwich St 附近', pos: { lat: 43.55, lon: -80.25, approx: true } });
});
