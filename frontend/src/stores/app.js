import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '@/api/client'
import { isMockEnabled, setMockEnabled } from '@/api/mock'

export const useAppStore = defineStore('app', () => {
  const mockMode = ref(isMockEnabled())
  const runs = ref([])
  const activeRunId = ref(null)
  const loadingRuns = ref(false)

  function toggleMock(val) {
    mockMode.value = val
    setMockEnabled(val)
    activeRunId.value = null
    refreshRuns()
  }

  async function refreshRuns() {
    loadingRuns.value = true
    try {
      const res = await api.listRuns()
      runs.value = res.items || []
      if ((!activeRunId.value || !runs.value.some((r) => r.id === activeRunId.value)) && runs.value.length > 0) {
        activeRunId.value = runs.value[0].id
      } else if (runs.value.length === 0) {
        activeRunId.value = null
      }
    } catch {
      runs.value = []
      activeRunId.value = null
    } finally {
      loadingRuns.value = false
    }
  }

  function setActiveRun(id) {
    activeRunId.value = id
  }

  return {
    mockMode,
    runs,
    activeRunId,
    loadingRuns,
    toggleMock,
    refreshRuns,
    setActiveRun
  }
})
