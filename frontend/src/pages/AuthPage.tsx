import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, Sparkles, Brain, Zap, ArrowRight, Mail, Lock, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { authApi } from '@/api/client'
import { useAuthStore } from '@/store/authStore'
import { cn } from '@/lib/utils'

const features = [
    { icon: Brain, label: 'AI-генерація конспектів', desc: 'Структурований конспект з будь-якого PDF' },
    { icon: Sparkles, label: 'Глосарій термінів', desc: 'Автоматичний словник з визначеннями' },
    { icon: Zap, label: 'Тести Bloom Taxonomy', desc: 'MCQ та відкриті питання 6 рівнів' },
]

export default function AuthPage() {
    const [mode, setMode] = useState<'login' | 'register'>('login')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const navigate = useNavigate()
    const { setAuth } = useAuthStore()

    const [form, setForm] = useState({
        email: '', password: '', password2: '', first_name: '', last_name: '',
    })

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm(f => ({ ...f, [e.target.name]: e.target.value }))

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError('')
        try {
            if (mode === 'register') {
                const res = await authApi.register(form)
                setAuth(res.data.user, res.data.access, res.data.refresh)
            } else {
                const res = await authApi.login({ email: form.email, password: form.password })
                const profile = await import('@/api/client').then(m => m.authApi.profile())
                setAuth(profile.data, res.data.access, res.data.refresh)
            }
            navigate('/dashboard')
        } catch (err: unknown) {
            const e = err as { response?: { data?: Record<string, string[]> } }
            const msgs = e.response?.data
            if (msgs) {
                const first = Object.values(msgs)[0]
                setError(Array.isArray(first) ? first[0] : String(first))
            } else {
                setError('Помилка підключення до сервера')
            }
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen flex bg-[#0A0F1E] overflow-hidden">
            {/* Left — Branding */}
            <div className="hidden lg:flex flex-col justify-between w-1/2 p-12 relative">
                {/* Gradient orbs */}
                <div className="absolute top-20 left-20 w-72 h-72 bg-blue-600/20 rounded-full blur-3xl" />
                <div className="absolute bottom-32 right-10 w-64 h-64 bg-violet-600/20 rounded-full blur-3xl" />

                <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-16">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
                            <BookOpen size={20} className="text-white" />
                        </div>
                        <span className="text-xl font-bold text-white tracking-tight">EduGen</span>
                    </div>

                    <h1 className="text-5xl font-bold text-white leading-tight mb-6">
                        Навчайся швидше
                        <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent block">
                            з силою AI
                        </span>
                    </h1>
                    <p className="text-slate-400 text-lg mb-12 leading-relaxed">
                        Завантажуй лекції, отримуй конспекти, глосарії та тести — автоматично.
                    </p>

                    <div className="space-y-4">
                        {features.map(({ icon: Icon, label, desc }) => (
                            <div key={label} className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/30 to-violet-500/30 flex items-center justify-center flex-shrink-0">
                                    <Icon size={18} className="text-blue-300" />
                                </div>
                                <div>
                                    <p className="font-semibold text-white text-sm">{label}</p>
                                    <p className="text-slate-400 text-sm">{desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <p className="text-slate-600 text-sm relative z-10">© 2026 EduGen · Powered by Gemini AI</p>
            </div>

            {/* Right — Auth Form */}
            <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
                <div className="w-full max-w-md">
                    {/* Mobile logo */}
                    <div className="flex items-center gap-2 mb-8 lg:hidden">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center">
                            <BookOpen size={18} className="text-white" />
                        </div>
                        <span className="text-lg font-bold text-white">EduGen</span>
                    </div>

                    <Card className="border-white/10 bg-white/5 backdrop-blur-xl shadow-2xl">
                        <CardHeader className="pb-4">
                            <CardTitle className="text-2xl">
                                {mode === 'login' ? 'З поверненням 👋' : 'Створити акаунт'}
                            </CardTitle>
                            <CardDescription className="text-slate-400">
                                {mode === 'login'
                                    ? 'Увійдіть, щоб продовжити навчання'
                                    : 'Почніть генерувати контент безкоштовно'}
                            </CardDescription>
                        </CardHeader>

                        <CardContent>
                            {/* Mode toggle */}
                            <div className="flex rounded-xl bg-white/5 p-1 mb-6 border border-white/10">
                                {(['login', 'register'] as const).map((m) => (
                                    <button
                                        key={m}
                                        onClick={() => { setMode(m); setError('') }}
                                        className={cn(
                                            'flex-1 py-2 text-sm font-medium rounded-lg transition-all',
                                            mode === m ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                                        )}
                                    >
                                        {m === 'login' ? 'Увійти' : 'Реєстрація'}
                                    </button>
                                ))}
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-4">
                                {mode === 'register' && (
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="relative">
                                            <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                                            <Input name="first_name" placeholder="Ім'я" onChange={handleChange} className="pl-9" required />
                                        </div>
                                        <Input name="last_name" placeholder="Прізвище" onChange={handleChange} required />
                                    </div>
                                )}

                                <div className="relative">
                                    <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                                    <Input name="email" type="email" placeholder="Email" onChange={handleChange} className="pl-9" required />
                                </div>

                                <div className="relative">
                                    <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                                    <Input name="password" type="password" placeholder="Пароль" onChange={handleChange} className="pl-9" required />
                                </div>

                                {mode === 'register' && (
                                    <div className="relative">
                                        <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                                        <Input name="password2" type="password" placeholder="Підтвердити пароль" onChange={handleChange} className="pl-9" required />
                                    </div>
                                )}

                                {error && (
                                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
                                        {error}
                                    </div>
                                )}

                                <Button type="submit" className="w-full h-11 mt-2" disabled={loading}>
                                    {loading ? (
                                        <span className="flex items-center gap-2">
                                            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            Зачекайте...
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-2">
                                            {mode === 'login' ? 'Увійти' : 'Зареєструватися'}
                                            <ArrowRight size={16} />
                                        </span>
                                    )}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    )
}
