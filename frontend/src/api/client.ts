import axios from 'axios'

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
    headers: { 'Content-Type': 'application/json' },
})

// Attach JWT token to every request
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('access_token')
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

// Auto-refresh JWT on 401
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const original = error.config
        if (error.response?.status === 401 && !original._retry) {
            original._retry = true
            const refresh = localStorage.getItem('refresh_token')
            if (refresh) {
                try {
                    const res = await axios.post('/api/auth/token/refresh/', { refresh })
                    localStorage.setItem('access_token', res.data.access)
                    original.headers.Authorization = `Bearer ${res.data.access}`
                    return api(original)
                } catch {
                    localStorage.clear()
                    window.location.href = '/login'
                }
            }
        }
        return Promise.reject(error)
    }
)

export default api

// ============================================================
// Auth API
// ============================================================
export const authApi = {
    register: (data: { email: string; first_name: string; last_name: string; password: string; password2: string }) =>
        api.post('/auth/register/', data),
    login: (data: { email: string; password: string }) =>
        api.post('/auth/login/', data),
    logout: (refresh: string) =>
        api.post('/auth/logout/', { refresh }),
    profile: () =>
        api.get('/auth/profile/'),
}

// ============================================================
// Documents API
// ============================================================
export const documentsApi = {
    list: () => api.get('/documents/'),
    get: (id: string) => api.get(`/documents/${id}/`),
    upload: (formData: FormData) =>
        api.post('/documents/upload/', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
    fromUrl: (data: { title: string; url: string }) =>
        api.post('/documents/from-url/', data),
    status: (id: string) => api.get(`/documents/${id}/status/`),
    delete: (id: string) => api.delete(`/documents/${id}/`),
    chunks: (id: string) => api.get(`/documents/${id}/chunks/`),
}

// ============================================================
// Generation API
// ============================================================
export const generationApi = {
    create: (data: {
        document_id: string
        generation_type: string
        config?: { bloom_level?: number; question_count?: number; section_filter?: string }
    }) => api.post('/generate/', data),
    list: () => api.get('/generate/'),
    status: (id: string) => api.get(`/generate/${id}/status/`),
    result: (id: string) => api.get(`/generate/${id}/result/`),
}

// ============================================================
// Export API
// ============================================================
export const exportApi = {
    pdf: (sessionId: string) =>
        api.get(`/export/${sessionId}/pdf/`, { responseType: 'blob' }),
    markdown: (sessionId: string) =>
        api.get(`/export/${sessionId}/markdown/`, { responseType: 'blob' }),
    anki: (sessionId: string) =>
        api.get(`/export/${sessionId}/anki/`, { responseType: 'blob' }),
    moodle: (sessionId: string) =>
        api.get(`/export/${sessionId}/moodle/`, { responseType: 'blob' }),
}

// ============================================================
// Workspaces API
// ============================================================
export const workspacesApi = {
    list: () => api.get('/workspaces/'),
    get: (id: string) => api.get(`/workspaces/${id}/`),
    create: (data: { title: string; description?: string }) =>
        api.post('/workspaces/', data),
    update: (id: string, data: { title?: string; description?: string }) =>
        api.patch(`/workspaces/${id}/`, data),
    delete: (id: string) => api.delete(`/workspaces/${id}/`),
}

