<template>
  <OverviewView v-if="page === 'overview'" @start-demo="startDemo" />
  <LoginView
    v-else-if="page === 'login'"
    @authenticated="setCurrentUser"
    @show-overview="showOverview"
  />
  <ChatView
    v-if="currentUser"
    v-show="page === 'chat'"
    :current-user="currentUser"
    @logout="logout"
    @show-overview="showOverview"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';
import OverviewView from './components/OverviewView.vue';
import LoginView from './components/LoginView.vue';
import ChatView from './components/ChatView.vue';
import type { LoginResult } from './types/im';

const savedToken = sessionStorage.getItem('im.token');
const savedUserId = sessionStorage.getItem('im.userId');
const savedUsername = sessionStorage.getItem('im.username');

const currentUser = ref<LoginResult | null>(
  savedToken && savedUserId && savedUsername
    ? {
        token: savedToken,
        userId: Number(savedUserId),
        username: savedUsername,
        expiresAt: 0,
      }
    : null,
);
const page = ref<'overview' | 'login' | 'chat'>(currentUser.value ? 'chat' : 'overview');

function setCurrentUser(user: LoginResult) {
  currentUser.value = user;
  page.value = 'chat';
}

function startDemo() {
  page.value = currentUser.value ? 'chat' : 'login';
}

function showOverview() {
  page.value = 'overview';
}

function logout() {
  currentUser.value = null;
  page.value = 'login';
}
</script>
