import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/proofs', name: 'proofs', component: () => import('@/views/IssueProofs.vue') },
    { path: '/circulation', name: 'circulation', component: () => import('@/views/IssueCirculation.vue') },
    { path: '/readers', name: 'readers', component: () => import('@/views/IssueReader.vue') },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router
