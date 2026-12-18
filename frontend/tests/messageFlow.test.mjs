import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/demo/messageFlow.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { buildFlowSteps, flowScenarios } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('sender confirmation follows persistence and precedes device receipt in every scenario', () => {
  for (const { id } of flowScenarios) {
    const steps = buildFlowSteps(id);
    const persisted = steps.findIndex((step) => step.persisted);
    const confirmed = steps.findIndex((step) => step.senderConfirmed);
    const received = steps.findIndex((step) => step.received?.length);
    assert.ok(persisted >= 0 && persisted < confirmed && confirmed < received, id);
  }
});

test('local delivery does not use RabbitMQ or the remote server', () => {
  assert.ok(buildFlowSteps('local').every((step) => !step.nodes.includes('mq') && !step.nodes.includes('server-b')));
});

test('remote delivery passes through the exchange and target queue before device receipt', () => {
  const steps = buildFlowSteps('remote');
  const published = steps.findIndex((step) => step.nodes.includes('mq'));
  const consumed = steps.findIndex((step) => step.nodes.includes('mq') && step.nodes.includes('server-b'));
  const received = steps.findIndex((step) => step.received?.includes('desktop'));
  assert.ok(published >= 0 && published < consumed && consumed < received);
});

test('multi-device delivery requires a separate receipt and ACK for each device', () => {
  const steps = buildFlowSteps('devices');
  const desktopAck = steps.findIndex((step) => step.acknowledged?.includes('desktop'));
  assert.ok(desktopAck >= 0);
  assert.ok(!steps.slice(0, desktopAck + 1).some((step) => step.acknowledged?.includes('mobile')));
  for (const device of ['desktop', 'mobile']) {
    const received = steps.findIndex((step) => step.received?.includes(device));
    const acknowledged = steps.findIndex((step) => step.acknowledged?.includes(device));
    assert.ok(received >= 0 && received < acknowledged, device);
  }
});

test('offline recovery uses sequence sync without inventing MQ buffering or a push ACK', () => {
  const steps = buildFlowSteps('offline');
  assert.ok(steps.some((step) => step.protocol === 'SYNC_REQUEST'));
  assert.ok(steps.at(-1).received.includes('desktop'));
  assert.ok(steps.every((step) => !step.nodes.includes('mq') && !step.acknowledged?.length));
});
