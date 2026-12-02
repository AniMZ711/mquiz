import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'setup', component: () => import('@/views/SetupView.vue') },
    { path: '/play', name: 'play', component: () => import('@/views/PlayView.vue') },
    { path: '/summary', name: 'summary', component: () => import('@/views/SummaryView.vue') },
    { path: '/rechtliches', name: 'legal', component: () => import('@/views/LegalView.vue') },
    {
      path: '/callback',
      name: 'spotify-callback',
      component: () => import('@/views/SpotifyCallbackView.vue'),
    },
  ],
})

export default router
