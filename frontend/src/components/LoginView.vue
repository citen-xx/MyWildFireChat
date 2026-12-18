<template>
  <main class="login-shell">
    <form class="login-panel" @submit.prevent="submit">
      <header class="login-heading">
        <button type="button" class="back-link" @click="emit('showOverview')">← 项目功能介绍</button>
        <p class="eyebrow">在线演示</p>
        <h1>登录即时通讯</h1>
        <p>登录后可使用单聊、群聊和断线同步演示。</p>
      </header>

      <label>
        用户名
        <input v-model="username" autocomplete="username" placeholder="请输入用户名" required />
      </label>
      <label>
        密码
        <input v-model="password" type="password" autocomplete="current-password" placeholder="请输入密码" required />
      </label>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button type="submit" class="primary-button" :disabled="loading">
        {{ loading ? '正在登录...' : '登录' }}
      </button>

      <section class="demo-accounts" aria-label="演示账号">
        <div class="demo-accounts-header">
          <strong>演示账号</strong>
          <span>点击账号自动填入</span>
        </div>
        <button
          v-for="account in demoAccounts"
          :key="account.username"
          type="button"
          class="demo-account"
          :disabled="loading"
          @click="selectDemoAccount(account.username)"
        >
          <span>
            <strong>{{ account.name }}</strong>
            <small>{{ account.username }}</small>
          </span>
          <code>{{ account.password }}</code>
        </button>
      </section>
    </form>
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { login } from '../api/auth';
import type { LoginResult } from '../types/im';

const emit = defineEmits<{
  authenticated: [result: LoginResult];
  showOverview: [];
}>();

const username = ref('alice');
const password = ref('password123');
const loading = ref(false);
const error = ref('');
const demoAccounts = [
  { name: '爱丽丝', username: 'alice', password: 'password123' },
  { name: '鲍勃', username: 'bob', password: 'password123' },
  { name: '查理', username: 'charlie', password: 'password123' },
];

function selectDemoAccount(nextUsername: string) {
  username.value = nextUsername;
  password.value = 'password123';
  error.value = '';
}

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    const result = await login(username.value.trim(), password.value);
    sessionStorage.setItem('im.token', result.token);
    sessionStorage.setItem('im.userId', String(result.userId));
    sessionStorage.setItem('im.username', result.username);
    emit('authenticated', result);
  } catch {
    error.value = '登录失败，请检查演示账号或网络连接';
  } finally {
    loading.value = false;
  }
}
</script>
