import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Room } from '../server/room.ts';
test('vier Spieler mit derselben Farbe bekommen vier verschiedene', () => {
  const r = new (Room as any)('TEST', () => {}); for (let i = 0; i < 4; i++) r.add(null, { name: `S${i}`, car: 'sport', color: '#e0662b' });
  assert.equal(new Set(r.players.map((p: any) => p.color)).size, 4); assert.equal(r.players[0].color, '#e0662b'); r.close?.();
});
