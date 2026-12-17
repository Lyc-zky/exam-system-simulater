<template>
  <div class="app-root">
    <a class="skip-link" href="#main-content">跳至主内容</a>

    <header class="app-header">
      <div class="header-inner">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 19h16M6 15l4-4 3 3 5-7" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
          <div class="brand-text">
            <span class="brand-name">广州中考录取模拟系统</span>
            <span class="brand-meta">公办高中四批次投档引擎</span>
          </div>
        </div>

        <nav class="primary-nav" aria-label="主导航">
          <router-link
            v-for="item in navItems"
            :key="item.path"
            :to="item.path"
            class="nav-link"
            active-class="is-active"
          >
            <el-icon class="nav-icon" aria-hidden="true"><component :is="item.icon" /></el-icon>
            <span>{{ item.label }}</span>
          </router-link>
        </nav>

        <div class="header-status">
          <el-tooltip
            content="开启后使用本地内存规则仿真，关闭后请求 FastAPI /api 接口"
            placement="bottom"
          >
            <div class="mode-switch">
              <span class="mode-label">{{ appStore.mockMode ? 'Mock 仿真' : '真实后端' }}</span>
              <el-switch
                :model-value="appStore.mockMode"
                size="small"
                aria-label="切换数据源模式"
                @change="appStore.toggleMock"
              />
            </div>
          </el-tooltip>
        </div>
      </div>
    </header>

    <main id="main-content" class="app-main" tabindex="-1">
      <router-view />
    </main>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()

const navItems = [
  { path: '/data', label: '数据与计划', icon: 'Grid' },
  { path: '/run', label: '投档控制台', icon: 'VideoPlay' },
  { path: '/results', label: '结果与统计', icon: 'DataAnalysis' },
  { path: '/cases', label: '滑档 A/B 对照', icon: 'Switch' }
]

onMounted(() => {
  appStore.refreshRuns()
})
</script>

<style scoped>
.app-root {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

.app-header {
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--color-bg-surface);
  border-bottom: 1px solid var(--color-border);
}

.header-inner {
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
  padding: 0 var(--space-6);
  min-height: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  flex-wrap: wrap;
}

.brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.brand-mark {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  background: var(--color-accent);
  color: var(--color-on-accent);
}

.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.brand-name {
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.25;
  color: var(--color-text-primary);
  white-space: nowrap;
}

.brand-meta {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  white-space: nowrap;
}

.primary-nav {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  flex-wrap: wrap;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px 7px 12px;
  border-radius: var(--radius-md);
  text-decoration: none;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text-secondary);
  white-space: nowrap;
  transition: background-color 150ms ease, color 150ms ease;
}

.nav-icon {
  flex-shrink: 0;
}

@media (hover: hover) {
  .nav-link:hover {
    background: var(--color-bg-subtle);
    color: var(--color-text-primary);
  }
}

.nav-link.is-active {
  background: var(--color-accent-soft);
  color: var(--color-accent);
  font-weight: 600;
}

.header-status {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-shrink: 0;
}

.mode-switch {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: 5px 10px;
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.mode-label {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-text-secondary);
  white-space: nowrap;
}

.app-main {
  flex: 1;
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
  padding: var(--space-6);
  min-width: 0;
}

@media (max-width: 768px) {
  .header-inner {
    padding: var(--space-2) var(--space-4);
  }
  .app-main {
    padding: var(--space-4);
  }
}
</style>
