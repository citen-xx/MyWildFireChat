<template>
  <main class="overview-shell">
    <div class="overview-page">
      <header class="overview-nav">
        <div class="overview-brand">
          <span class="brand-mark">IM</span>
          <span>即时通讯演示</span>
        </div>
        <button type="button" class="nav-action" @click="emit('startDemo')">进入在线演示</button>
      </header>

      <section class="overview-hero">
        <div class="overview-copy">
          <p class="eyebrow">MyWildFireChat · 项目介绍</p>
          <h1>让实时沟通<br />稳定、清晰、可验证</h1>
          <p class="overview-lead">
            基于 Vue 3 与 Spring Boot 构建的即时通讯演示，覆盖实时消息、可靠投递、断线重连和群组会话。
          </p>
          <div class="overview-hero-actions">
            <button type="button" class="primary-button overview-cta" @click="emit('startDemo')">
              开始体验
              <span aria-hidden="true">→</span>
            </button>
            <a class="nav-action" href="#message-flow">查看消息流转 ↓</a>
          </div>
          <p class="overview-caption">无需注册 · 提供可直接使用的演示账号</p>
        </div>

        <div class="architecture-card" aria-label="系统架构">
          <div class="architecture-heading">
            <span class="architecture-dot"></span>
            在线消息链路
          </div>
          <div class="architecture-node client-node">Vue 3 客户端</div>
          <div class="architecture-connector"><span>HTTPS · WSS</span></div>
          <div class="architecture-node service-node">Spring Boot 服务</div>
          <div class="architecture-connectors"><span></span><span></span><span></span></div>
          <div class="architecture-stores">
            <span>MySQL</span>
            <span>Redis</span>
            <span>RabbitMQ</span>
          </div>
          <p>消息经服务端校验、存储与投递后到达会话双方</p>
        </div>
      </section>

      <section class="feature-section" aria-labelledby="feature-heading">
        <div class="section-heading">
          <div>
            <p class="eyebrow">核心能力</p>
            <h2 id="feature-heading">从连接到消息交付</h2>
          </div>
          <span>消息投递与多设备会话</span>
        </div>

        <div class="feature-grid">
          <article class="feature-card">
            <span class="feature-index">01</span>
            <h3>实时单聊</h3>
            <p>通过 WebSocket 建立长连接，在线消息可即时推送到会话双方。</p>
          </article>
          <article class="feature-card">
            <span class="feature-index">02</span>
            <h3>可靠消息投递</h3>
            <p>消息带有投递状态和序列信息，支持确认、去重与顺序展示。</p>
          </article>
          <article class="feature-card">
            <span class="feature-index">03</span>
            <h3>断线重连与同步</h3>
            <p>连接恢复后按会话游标补拉历史消息，保持消息记录连续。</p>
          </article>
          <article class="feature-card">
            <span class="feature-index">04</span>
            <h3>群组会话</h3>
            <p>支持创建群聊、查看成员，并进行群内消息交流。</p>
          </article>
          <article class="feature-card">
            <span class="feature-index">05</span>
            <h3>多设备登录</h3>
            <p>同一账号可在多台设备在线，消息按设备投递并独立确认。</p>
          </article>
        </div>
      </section>

      <MessageFlowDemo @start-demo="emit('startDemo')" />

      <footer class="overview-footer">
        <span>技术栈</span>
        <div class="technology-list" aria-label="技术栈">
          <span>Vue 3</span>
          <span>TypeScript</span>
          <span>Spring Boot</span>
          <span>WebSocket</span>
          <span>MySQL</span>
          <span>Redis</span>
          <span>RabbitMQ</span>
        </div>
        <button type="button" class="footer-link" @click="emit('startDemo')">查看在线演示 →</button>
      </footer>
    </div>
  </main>
</template>

<script setup lang="ts">
import MessageFlowDemo from './MessageFlowDemo.vue';

const emit = defineEmits<{
  startDemo: [];
}>();
</script>

<style scoped>
.feature-grid {
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
}

.overview-hero-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.overview-hero-actions a {
  color: #1d4ed8;
  text-decoration: none;
  border: 1px solid #bfdbfe;
  font-size: 14px;
}

.overview-hero-actions a:hover {
  background: #eff6ff;
}

.overview-hero-actions a:focus-visible {
  outline: 3px solid #bfdbfe;
  outline-offset: 2px;
}

@media (max-width: 540px) {
  .feature-grid {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
