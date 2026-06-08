import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface User {
    id: string
    email: string
    full_name: string
    documents_count: number
    generations_count: number
}

interface AuthState {
    user: User | null
    accessToken: string | null
    refreshToken: string | null
    isAuthenticated: boolean
    setAuth: (user: User, access: string, refresh: string) => void
    logout: () => void
    setUser: (user: User) => void
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,

            setAuth: (user, access, refresh) => {
                localStorage.setItem('access_token', access)
                localStorage.setItem('refresh_token', refresh)
                set({ user, accessToken: access, refreshToken: refresh, isAuthenticated: true })
            },

            logout: () => {
                localStorage.removeItem('access_token')
                localStorage.removeItem('refresh_token')
                set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false })
            },

            setUser: (user) => set({ user }),
        }),
        { name: 'edugen-auth', partialize: (s) => ({ user: s.user, isAuthenticated: s.isAuthenticated }) }
    )
)
