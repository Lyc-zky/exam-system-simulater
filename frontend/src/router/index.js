import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  { path: '/', redirect: '/data' },
  {
    path: '/data',
    name: 'data',
    component: () => import('@/views/DataManageView.vue'),
    meta: { title: '数据与计划管理' }
  },
  {
    path: '/run',
    name: 'run',
    component: () => import('@/views/RunConsoleView.vue'),
    meta: { title: '投档运行控制台' }
  },
  {
    path: '/results',
    name: 'results',
    component: () => import('@/views/ResultsBoardView.vue'),
    meta: { title: '结果查询与统计看板' }
  },
  {
    path: '/cases',
    name: 'cases',
    component: () => import('@/views/CasesCompareView.vue'),
    meta: { title: '高分滑档 A/B 对照' }
  },
  { path: '/:pathMatch(.*)*', redirect: '/data' }
]

export default createRouter({
  history: createWebHistory(),
  routes
})
