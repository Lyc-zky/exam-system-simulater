import axios from 'axios'
import { ElMessage } from 'element-plus'
import { mockRequest, isMockEnabled } from './mock'

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 15000
})

http.interceptors.response.use(
  (res) => res,
  (err) => {
    const data = err.response?.data
    if (data?.errors && Array.isArray(data.errors)) {
      return Promise.reject(err)
    }
    const msg = data?.detail || data?.message || err.message || '请求失败'
    ElMessage.error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    return Promise.reject(err)
  }
)

export async function request(config) {
  if (isMockEnabled()) {
    try {
      return await mockRequest(config)
    } catch (error) {
      if (config.url !== '/data/import' && !config.url.startsWith('/runs') && config.url !== '/cases/compare') {
        ElMessage.error(error.message)
      }
      throw error
    }
  }
  const res = await http.request(config)
  return res.data
}

export const api = {
  // 基础数据
  listEntities: (entity, params) => request({ method: 'GET', url: `/${entity}`, params }),
  createEntity: (entity, data) => request({ method: 'POST', url: `/${entity}`, data }),
  updateEntity: (entity, id, data) => request({ method: 'PUT', url: `/${entity}/${id}`, data }),
  deleteEntity: (entity, id) => request({ method: 'DELETE', url: `/${entity}/${id}` }),

  // 导入、模板与生成
  downloadTemplate: (entity, format = 'xlsx') =>
    request({ method: 'GET', url: `/data/template/${entity}`, params: { format }, responseType: 'blob' }),
  importData: (formData) =>
    request({ method: 'POST', url: '/data/import', data: formData, headers: { 'Content-Type': 'multipart/form-data' } }),
  generateData: (payload) => request({ method: 'POST', url: '/data/generate', data: payload }),

  // 投档运行
  validateRun: (payload) => request({ method: 'POST', url: '/runs/validate', data: payload }),
  createRun: (payload) => request({ method: 'POST', url: '/runs', data: payload }),
  listRuns: (params) => request({ method: 'GET', url: '/runs', params }),
  getRun: (runId) => request({ method: 'GET', url: `/runs/${runId}` }),

  // 结果与统计
  getStats: (runId) => request({ method: 'GET', url: `/stats/${runId}` }),
  getPlanResults: (runId, params) => request({ method: 'GET', url: `/results/${runId}/plans`, params }),
  getSchoolResults: (runId, params) => request({ method: 'GET', url: `/results/${runId}/schools`, params }),
  getJuniorResults: (runId, params) => request({ method: 'GET', url: `/results/${runId}/juniors`, params }),
  getCandidateResults: (runId, params) => request({ method: 'GET', url: `/results/${runId}/candidates`, params }),
  getCandidateTrace: (runId, candidateId) =>
    request({ method: 'GET', url: `/results/${runId}/candidate/${candidateId}` }),
  exportResults: (runId, format = 'xlsx') =>
    request({ method: 'GET', url: `/export/${runId}`, params: { format }, responseType: 'blob' }),

  // 高分滑档 A/B 对照
  compareCase: (payload) => request({ method: 'POST', url: '/cases/compare', data: payload })
}
