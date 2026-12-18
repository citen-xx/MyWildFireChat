<template>
  <section id="message-flow" class="flow-lab" aria-labelledby="flow-heading">
    <div class="section-heading">
      <div>
        <p class="eyebrow">消息流转实验室</p>
        <h2 id="flow-heading">一条消息，怎样到达对方？</h2>
      </div>
      <span class="simulation-label">交互流程模拟</span>
    </div>
    <p class="flow-intro">点击播放，跟随消息经过客户端、存储、路由和消息队列。此处模拟代码中的处理流程，跨节点拓扑用于讲解架构。</p>

    <div class="flow-scenarios" role="group" aria-label="选择消息场景">
      <button
        v-for="item in flowScenarios" :key="item.id" type="button"
        :aria-pressed="scenario === item.id" :class="{ selected: scenario === item.id }"
        @click="selectScenario(item.id)"
      >{{ item.title }}</button>
    </div>
    <p class="flow-scenario-description">{{ scenarioInfo.description }}</p>

    <div class="flow-workspace">
      <div class="flow-stage">
        <div class="flow-envelope">
          <span>爱丽丝 → 鲍勃</span>
          <strong>你好，一起体验实时通讯吧！</strong>
          <small>messageId: demo-001 · sequence: 42</small>
        </div>

        <div class="flow-map" aria-label="消息经过的组件，当前步骤高亮">
          <div class="flow-map-row">
            <div class="flow-node" :class="nodeClass('sender')"><small>发送方</small><strong>爱丽丝</strong><span>{{ senderState }}</span></div>
            <span class="flow-arrow" aria-hidden="true">↔</span>
            <div class="flow-node" :class="nodeClass('server-a')"><small>接入服务</small><strong>IM 节点 A</strong><span>鉴权 · 消息处理</span></div>
          </div>
          <div class="flow-map-row flow-store-row">
            <div class="flow-node" :class="nodeClass('mysql')"><small>消息事实源</small><strong>MySQL</strong><span>{{ persisted ? '消息已持久化' : '等待写入' }}</span></div>
            <div class="flow-node redis-node" :class="nodeClass('redis')"><small>序列 · 路由 · ACK</small><strong>Redis</strong><span>按用户与设备定位</span></div>
          </div>
          <div v-if="scenario === 'remote' || scenario === 'devices'" class="flow-map-row">
            <div class="flow-node mq-node" :class="nodeClass('mq')"><small>跨节点转发</small><strong>RabbitMQ</strong><span>Direct Exchange → 队列</span></div>
            <span class="flow-arrow" aria-hidden="true">→</span>
            <div class="flow-node" :class="nodeClass('server-b')"><small>目标服务</small><strong>IM 节点 B</strong><span>消费 · 定位 · 推送</span></div>
          </div>
          <div v-else-if="scenario === 'local'" class="flow-path-note">本地连接直达 · 当前路径无需跨节点 MQ 转发</div>
          <div v-else class="flow-path-note">离线期间保留 MySQL 消息 · 重连后由节点 B 响应同步</div>
          <div class="flow-device-grid" :class="{ 'single-device': scenario !== 'devices' }">
            <div class="flow-node device-node" :class="nodeClass('desktop')"><small>鲍勃 · 电脑</small><strong>{{ deviceState('desktop') }}</strong><span>{{ scenario === 'local' || scenario === 'devices' ? '连接节点 A' : '连接节点 B' }} · desktop</span></div>
            <div v-if="scenario === 'devices'" class="flow-node device-node" :class="nodeClass('mobile')"><small>鲍勃 · 手机</small><strong>{{ deviceState('mobile') }}</strong><span>连接节点 B · mobile</span></div>
          </div>
        </div>

        <div class="flow-controls">
          <button type="button" class="primary-button" @click="togglePlayback">{{ playing ? '暂停' : cursor === steps.length - 1 ? '重新播放' : cursor < 0 ? '播放消息流' : '继续播放' }}</button>
          <button type="button" :disabled="cursor >= steps.length - 1" @click="nextStep">下一步</button>
          <button type="button" :disabled="cursor < 0" @click="reset">重置</button>
          <span>{{ Math.max(cursor + 1, 0) }} / {{ steps.length }}</span>
        </div>
      </div>

      <div class="flow-explanation">
        <div class="flow-current" aria-live="polite" aria-atomic="true">
          <span class="flow-protocol">{{ currentStep?.protocol ?? 'READY' }}</span>
          <h3>{{ currentStep?.title ?? '准备好，跟随消息出发' }}</h3>
          <p>{{ currentStep?.description ?? '可自动播放，也可点击右侧步骤逐一查看。橙色表示 RabbitMQ，绿色表示 Redis，蓝色高亮当前经过的其他组件。' }}</p>
        </div>
        <ol class="flow-timeline" aria-label="消息处理步骤">
          <li v-for="(step, index) in steps" :key="`${scenario}-${index}`">
            <button type="button" :class="{ current: index === cursor, completed: index < cursor }" :aria-current="index === cursor ? 'step' : undefined" @click="seek(index)">
              <span>{{ index < cursor ? '✓' : String(index + 1).padStart(2, '0') }}</span>
              <span>{{ step.title }}<small>{{ step.protocol }}</small></span>
            </button>
          </li>
        </ol>
      </div>
    </div>

    <div class="flow-tech-notes">
      <article><span class="tech-dot mq-dot"></span><h3>RabbitMQ：找到目标节点</h3><p>Direct Exchange 按 serverId 路由到目标队列，跨节点投递再由设备独立 ACK。业务消息长期保存在 MySQL。</p></article>
      <article><span class="tech-dot redis-dot"></span><h3>Redis：组织消息流</h3><p>递增序列支持增量同步；在线路由定位设备；Pending ACK 跟踪确认与重试。当前实现使用键值、集合与有序集合。</p></article>
    </div>

    <div class="multi-device-guide">
      <div><p class="eyebrow">多设备会话</p><h3>一个账号，多个独立连接</h3><p>不同 deviceId 可以同时在线；相同 deviceId 再次连接时，新连接替换旧连接。每个接收设备独立确认消息。</p></div>
      <ol><li>在电脑浏览器用爱丽丝登录，准备发送消息。</li><li>在另一个独立浏览器或隐私窗口用鲍勃登录。</li><li>在手机浏览器也用鲍勃登录，观察两个接收端收到同一条消息。</li></ol>
      <button type="button" class="nav-action" @click="emit('startDemo')">打开真实聊天演示 →</button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { buildFlowSteps, flowScenarios, type FlowNode, type FlowScenario } from '../demo/messageFlow';

const emit = defineEmits<{ startDemo: [] }>();
const scenario = ref<FlowScenario>('remote');
const cursor = ref(-1);
const playing = ref(false);
let timer: ReturnType<typeof setInterval> | undefined;
const steps = computed(() => buildFlowSteps(scenario.value));
const scenarioInfo = computed(() => flowScenarios.find((item) => item.id === scenario.value)!);
const currentStep = computed(() => steps.value[cursor.value]);
const completedSteps = computed(() => steps.value.slice(0, cursor.value + 1));
const persisted = computed(() => completedSteps.value.some((step) => step.persisted));
const senderState = computed(() => completedSteps.value.some((step) => step.senderConfirmed) ? '服务端已确认发送' : cursor.value >= 0 ? '发送中' : '准备发送');

function pause() {
  if (timer !== undefined) clearInterval(timer);
  timer = undefined;
  playing.value = false;
}

function reset() {
  pause();
  cursor.value = -1;
}

function selectScenario(nextScenario: FlowScenario) {
  reset();
  scenario.value = nextScenario;
}

function seek(index: number) {
  pause();
  cursor.value = index;
}

function nextStep() {
  seek(Math.min(cursor.value + 1, steps.value.length - 1));
}

function togglePlayback() {
  if (playing.value) {
    pause();
    return;
  }
  if (cursor.value >= steps.value.length - 1) {
    cursor.value = -1;
  }
  cursor.value += 1;
  if (cursor.value === steps.value.length - 1) return;
  playing.value = true;
  timer = setInterval(() => {
    cursor.value += 1;
    if (cursor.value >= steps.value.length - 1) pause();
  }, 2200);
}

function nodeClass(node: FlowNode) {
  return {
    active: currentStep.value?.nodes.includes(node),
    visited: completedSteps.value.some((step) => step.nodes.includes(node)),
  };
}

function deviceState(device: 'desktop' | 'mobile') {
  if (completedSteps.value.some((step) => step.acknowledged?.includes(device))) {
    return '已处理并确认 ACK';
  }
  if (completedSteps.value.some((step) => step.received?.includes(device))) {
    return scenario.value === 'offline' ? '已同步缺失消息' : '收到消息 · 等待 ACK';
  }
  if (scenario.value === 'offline' && cursor.value < 5) {
    return '设备离线';
  }
  return '在线 · 等待消息';
}

onUnmounted(pause);
</script>

<style scoped>
.flow-lab {
  padding: 32px 0 44px;
  border-top: 1px solid #e2e8f0;
  scroll-margin-top: 24px;
}

.flow-intro, .flow-scenario-description {
  color: #64748b;
  font-size: 14px;
  line-height: 1.8;
}

.flow-intro {
  max-width: 820px;
  margin: -6px 0 24px;
}

.simulation-label {
  border: 1px solid #cbd5e1;
  border-radius: 999px;
  padding: 5px 12px;
  white-space: nowrap;
}

.flow-scenarios {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.flow-scenarios button {
  border-radius: 6px;
  padding: 10px 18px;
  font-size: 13px;
}

.flow-scenarios button.selected {
  border-color: #2563eb;
  background: #eff6ff;
  color: #1d4ed8;
}

.flow-scenario-description {
  min-height: 26px;
  margin: 14px 0 18px;
}

.flow-workspace {
  display: grid;
  grid-template-columns: 1fr 1fr;
  overflow: hidden;
  border: 1px solid #dbe3ee;
  border-radius: 12px;
  background: #fff;
}

.flow-stage {
  padding: 24px;
  background: #f8fafc;
  border-right: 1px solid #e2e8f0;
}

.flow-envelope {
  display: grid;
  gap: 8px;
  margin-bottom: 24px;
  border-left: 3px solid #2563eb;
  border-radius: 0 6px 6px 0;
  padding: 14px;
  background: #eff6ff;
}

.flow-envelope > span {
  color: #1d4ed8;
  font-size: 12px;
}

.flow-envelope strong {
  font-size: 14px;
}

.flow-envelope small {
  color: #64748b;
  font-size: 11px;
  overflow-wrap: anywhere;
}

.flow-map {
  display: grid;
  gap: 12px;
}

.flow-map-row {
  display: grid;
  grid-template-columns: 1fr 26px 1fr;
  align-items: center;
}

.flow-store-row {
  grid-template-columns: 1fr 1fr;
  gap: 26px;
}

.flow-arrow {
  color: #94a3b8;
  text-align: center;
}

.flow-node {
  display: grid;
  gap: 6px;
  min-width: 0;
  min-height: 94px;
  border: 1px solid #dbe3ee;
  border-radius: 8px;
  padding: 12px;
  background: #fff;
  transition: border-color 180ms, background-color 180ms, box-shadow 180ms;
}

.flow-node small {
  color: #64748b;
  font-size: 11px;
}

.flow-node strong {
  color: #334155;
  font-size: 14px;
}

.flow-node > span {
  color: #64748b;
  font-size: 11px;
  overflow-wrap: anywhere;
}

.flow-node.visited {
  border-color: #93c5fd;
}

.flow-node.active {
  border-color: #2563eb;
  background: #eff6ff;
  box-shadow: 0 0 0 2px #dbeafe;
}

.mq-node {
  border-color: #fed7aa;
  background: #fff7ed;
}

.mq-node strong {
  color: #9a3412;
}

.mq-node.visited {
  border-color: #fb923c;
}

.mq-node.active {
  border-color: #ea580c;
  background: #ffedd5;
  box-shadow: 0 0 0 2px #fed7aa;
}

.redis-node {
  border-color: #a7f3d0;
  background: #f0fdf4;
}

.redis-node strong {
  color: #166534;
}

.redis-node.visited {
  border-color: #4ade80;
}

.redis-node.active {
  border-color: #16a34a;
  background: #dcfce7;
  box-shadow: 0 0 0 2px #bbf7d0;
}

.flow-path-note {
  border: 1px dashed #cbd5e1;
  border-radius: 6px;
  padding: 12px;
  color: #64748b;
  text-align: center;
  font-size: 12px;
  line-height: 1.8;
}

.flow-device-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 26px;
  border-top: 1px dashed #cbd5e1;
  padding-top: 14px;
}

.flow-device-grid.single-device {
  grid-template-columns: 1fr;
}

.device-node {
  background: #f1f5f9;
}

.flow-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 24px;
}

.flow-controls button {
  border-radius: 6px;
  padding: 10px 12px;
  font-size: 13px;
}

.flow-controls > span {
  margin-left: auto;
  color: #64748b;
  font-size: 12px;
}

.flow-explanation {
  display: flex;
  flex-direction: column;
  padding: 24px;
}

.flow-current {
  min-height: 155px;
  border-bottom: 1px solid #e2e8f0;
  padding-bottom: 16px;
}

.flow-protocol {
  display: inline-block;
  border-radius: 4px;
  padding: 5px 8px;
  background: #eff6ff;
  color: #1d4ed8;
  font: 11px ui-monospace, monospace;
  overflow-wrap: anywhere;
}

.flow-current h3 {
  margin: 12px 0 8px;
  color: #0f172a;
  font-size: 18px;
}

.flow-current p {
  margin: 0;
  color: #475569;
  font-size: 13px;
  line-height: 1.8;
}

.flow-timeline {
  display: grid;
  gap: 3px;
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
}

.flow-timeline button {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 8px;
  text-align: left;
  font-size: 13px;
}

.flow-timeline button > span:first-child {
  display: grid;
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  place-items: center;
  border-radius: 50%;
  background: #f1f5f9;
  color: #64748b;
  font-size: 11px;
}

.flow-timeline button small {
  display: block;
  margin-top: 3px;
  color: #64748b;
  font-size: 10px;
}

.flow-timeline button.completed > span:first-child {
  background: #dcfce7;
  color: #166534;
}

.flow-timeline button.current {
  border-color: #bfdbfe;
  background: #eff6ff;
}

.flow-timeline button.current > span:first-child {
  background: #2563eb;
  color: #fff;
}

.flow-tech-notes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-top: 16px;
}

.flow-tech-notes article {
  position: relative;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 18px 18px 18px 34px;
  background: #fff;
}

.tech-dot {
  position: absolute;
  left: 18px;
  top: 24px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.mq-dot {
  background: #ea580c;
}

.redis-dot {
  background: #16a34a;
}

.flow-tech-notes h3 {
  margin: 0 0 8px;
  color: #334155;
  font-size: 14px;
}

.flow-tech-notes p, .multi-device-guide p, .multi-device-guide li {
  margin: 0;
  color: #64748b;
  font-size: 13px;
  line-height: 1.8;
}

.multi-device-guide {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: start;
  gap: 12px 32px;
  margin-top: 24px;
  border: 1px solid #bfdbfe;
  border-radius: 10px;
  padding: 24px;
  background: #eff6ff;
}

.multi-device-guide h3 {
  margin: 8px 0;
  font-size: 18px;
}

.multi-device-guide ol {
  margin: 0;
  padding-left: 20px;
}

.multi-device-guide li + li {
  margin-top: 8px;
}

.multi-device-guide button {
  justify-self: start;
}

@media (max-width: 850px) {
  .flow-workspace {
    grid-template-columns: 1fr;
  }
  .flow-stage {
    border-right: 0;
    border-bottom: 1px solid #e2e8f0;
  }
  .flow-current {
    min-height: 0;
  }
}

@media (max-width: 540px) {
  .flow-tech-notes, .multi-device-guide {
    grid-template-columns: 1fr;
  }
  .flow-stage, .flow-explanation {
    padding: 16px;
  }
  .flow-scenarios {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .flow-node {
    padding: 10px;
  }
  .flow-map-row {
    grid-template-columns: 1fr 18px 1fr;
  }
  .flow-store-row, .flow-device-grid {
    grid-template-columns: 1fr 1fr;
    gap: 18px;
  }
  .multi-device-guide {
    padding: 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .flow-node {
    transition: none;
  }
}
</style>
