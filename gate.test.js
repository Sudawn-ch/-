const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Gate, State } = require('./gate.js');

function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  return new Gate();
}

test('正常开闭，同向重复操作不会延长动作', t => {
  const gate = setup(t);
  assert.equal(gate.state, State.CLOSED);
  gate.open();
  assert.equal(gate.state, State.OPENING);
  t.mock.timers.tick(500);
  gate.open();
  t.mock.timers.tick(500);
  assert.equal(gate.state, State.OPEN);
  gate.close();
  assert.equal(gate.state, State.CLOSING);
  t.mock.timers.tick(500);
  gate.close();
  t.mock.timers.tick(500);
  assert.equal(gate.state, State.CLOSED);
});

test('防夹中断关门，有人期间保持全开，离开后允许关门', t => {
  const gate = setup(t);
  gate.open();
  t.mock.timers.tick(1000);
  gate.close();
  t.mock.timers.tick(400);
  gate.setOccupied(true);
  assert.equal(gate.state, State.OPENING);
  assert.ok(gate.protectedOpen);
  t.mock.timers.tick(600);
  assert.equal(gate.state, State.OPENING);
  t.mock.timers.tick(400);
  gate.close();
  assert.equal(gate.state, State.OPEN);
  gate.setOccupied(false);
  assert.ok(!gate.protectedOpen);
  gate.close();
  t.mock.timers.tick(1000);
  assert.equal(gate.state, State.CLOSED);
});

test('防夹反转提前到位时立即允许通行，并取消原定时器', t => {
  const gate = setup(t);
  gate.open();
  t.mock.timers.tick(1000);
  gate.close();
  t.mock.timers.tick(400);
  gate.setOccupied(true);
  t.mock.timers.tick(350);
  gate.finishOpening();
  gate.pass();
  assert.equal(gate.count, 1);
  gate.setOccupied(false);
  gate.close();
  t.mock.timers.tick(650);
  assert.equal(gate.state, State.CLOSING);
});

test('故障取消动作并锁定开关门与占用开关', t => {
  const gate = setup(t);
  gate.open();
  gate.fault();
  gate.setOccupied(true);
  gate.finishOpening();
  assert.equal(gate.occupied, false);
  gate.open();
  gate.close();
  t.mock.timers.tick(2000);
  assert.equal(gate.state, State.FAULT);
});

test('复位后自检一秒，期间忽略操作', t => {
  const gate = setup(t);
  gate.fault();
  gate.reset();
  assert.equal(gate.state, State.UNKNOWN);
  t.mock.timers.tick(999);
  gate.open();
  gate.fault();
  assert.equal(gate.state, State.UNKNOWN);
  t.mock.timers.tick(1);
  assert.equal(gate.state, State.CLOSED);
});

test('模拟通过仅在全开时独立计数', t => {
  const entry = setup(t);
  const exit = new Gate();
  entry.pass();
  entry.open();
  entry.pass();
  t.mock.timers.tick(1000);
  entry.pass();
  entry.close();
  entry.pass();
  assert.equal(entry.count, 1);
  assert.equal(exit.count, 0);
  assert.equal(exit.state, State.CLOSED);
});

test('疏散覆盖故障与自检，锁定全开，退出后全关', t => {
  const gates = [setup(t), new Gate()];
  gates[0].fault();
  gates[1].reset();
  for (const gate of gates) {
    gate.setEvacuation(true);
    gate.close();
    gate.reset();
    gate.fault();
  }
  t.mock.timers.tick(1500);
  for (const gate of gates) {
    assert.equal(gate.state, State.OPEN);
    gate.setEvacuation(false);
    assert.equal(gate.state, State.CLOSED);
  }
});
