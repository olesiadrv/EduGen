import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    Upload, FileText, Globe, Loader2, CheckCircle2, AlertCircle, Clock,
    Trash2, ChevronRight, Plus, History, LogOut, BookOpen, LayoutDashboard,
    Sparkles, FolderOpen, X
} from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { documentsApi, workspacesApi } from '@/api/client'
import { useAuthStore } from '@/store/authStore'
import { cn } from '@/lib/utils'

type Document = {
    id: string; title: string; file_type: string; status: string
    total_chunks: number; processing_progress: number; processing_step: string
    error_message: string; created_at: string; language: string
}

const statusConfig: Record<string, { icon: typeof CheckCircle2; color: string; label: string }> = {
    ready: { icon: CheckCircle2, color: 'ready', label: 'Готово' },
    processing: { icon: Loader2, color: 'processing', label: 'Обробляється' },
    pending: { icon: Clock, color: 'pending', label: 'Очікує' },
    error: { icon: AlertCircle, color: 'error', label: 'Помилка' },
}

function Sidebar({ active }: { active: string }) {
    const navigate = useNavigate()
    const { user, logout } = useAuthStore()
    const navItems = [
        { id: 'dashboard', icon: LayoutDashboard, label: 'Дашборд', path: '/dashboard' },
        { id: 'history', icon: History, label: 'Історія', path: '/history' },
    ]
    return (
        <aside className="hidden md:flex flex-col w-64 min-h-screen bg-[#0D1423] border-r border-white/5 p-4">
            {/* Logo */}
            <div className="flex items-center gap-3 mb-8 px-2">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
                    <BookOpen size={18} className="text-white" />
                </div>
                <span className="text-lg font-bold text-white tracking-tight">EduGen</span>
            </div>

            {/* Nav */}
            <nav className="flex-1 space-y-1">
                {navItems.map(({ id, icon: Icon, label, path }) => (
                    <button
                        key={id}
                        onClick={() => navigate(path)}
                        className={cn(
                            'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                            active === id
                                ? 'bg-blue-600/20 text-blue-300 border border-blue-500/30'
                                : 'text-slate-400 hover:text-white hover:bg-white/5'
                        )}
                    >
                        <Icon size={18} />
                        {label}
                    </button>
                ))}
            </nav>

            {/* User */}
            <div className="border-t border-white/5 pt-4 mt-4">
                <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center text-xs font-bold text-white">
                        {user?.email?.[0]?.toUpperCase() ?? 'U'}
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-white truncate">{user?.full_name || user?.email}</p>
                        <p className="text-xs text-slate-500">{user?.documents_count ?? 0} документів</p>
                    </div>
                    <button onClick={logout} className="text-slate-500 hover:text-red-400 transition-colors">
                        <LogOut size={15} />
                    </button>
                </div>
            </div>
        </aside>
    )
}

export default function DashboardPage() {
    const navigate = useNavigate()
    const qc = useQueryClient()
    const [dragOver, setDragOver] = useState(false)
    const [urlMode, setUrlMode] = useState(false)
    const [urlInput, setUrlInput] = useState('')
    const [urlTitle, setUrlTitle] = useState('')
    const [uploading, setUploading] = useState(false)
    const [showNewRoom, setShowNewRoom] = useState(false)
    const [roomTitle, setRoomTitle] = useState('')
    const [roomDesc, setRoomDesc] = useState('')
    const [roomCreating, setRoomCreating] = useState(false)
    const fileRef = useRef<HTMLInputElement>(null)

    const handleCreateRoom = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!roomTitle.trim()) return
        setRoomCreating(true)
        try {
            const res = await workspacesApi.create({ title: roomTitle.trim(), description: roomDesc.trim() })
            setShowNewRoom(false); setRoomTitle(''); setRoomDesc('')
            navigate(`/workspaces/${res.data.id}`)
        } catch {/* handled */ } finally { setRoomCreating(false) }
    }

    const { data: docs = [], isLoading } = useQuery<Document[]>({
        queryKey: ['documents'],
        queryFn: () => documentsApi.list().then(r => r.data.results ?? r.data),
        refetchInterval: (q) => {
            const hasActive = (q.state.data as Document[] | undefined)?.some(
                d => d.status === 'processing' || d.status === 'pending'
            )
            return hasActive ? 3000 : false
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (id: string) => documentsApi.delete(id),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] }),
    })

    const uploadFile = useCallback(async (file: File) => {
        setUploading(true)
        const fd = new FormData()
        fd.append('file', file)
        fd.append('title', file.name.replace(/\.[^.]+$/, ''))
        try {
            await documentsApi.upload(fd)
            qc.invalidateQueries({ queryKey: ['documents'] })
        } catch {/* handled */ } finally { setUploading(false) }
    }, [qc])

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault(); setDragOver(false)
        const file = e.dataTransfer.files[0]
        if (file) uploadFile(file)
    }, [uploadFile])

    const handleUrlSubmit = async (e: React.FormEvent) => {
        e.preventDefault(); setUploading(true)
        try {
            await documentsApi.fromUrl({ title: urlTitle || urlInput, url: urlInput })
            qc.invalidateQueries({ queryKey: ['documents'] })
            setUrlInput(''); setUrlTitle(''); setUrlMode(false)
        } catch {/* handled */ } finally { setUploading(false) }
    }

    const fileTypeIcon = (type: string) =>
        type === 'web' ? <Globe size={16} className="text-cyan-400" /> : <FileText size={16} className="text-blue-400" />

    return (
        <div className="flex min-h-screen bg-[#0A0F1E]">
            <Sidebar active="dashboard" />
            <main className="flex-1 p-6 lg:p-8 overflow-auto">

                {/* Create Room Modal */}
                {showNewRoom && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
                        onClick={e => e.target === e.currentTarget && setShowNewRoom(false)}>
                        <div className="bg-[#141C2F] border border-white/10 rounded-3xl p-6 w-full max-w-md shadow-2xl">
                            <div className="flex items-center justify-between mb-5">
                                <h2 className="text-white font-bold text-lg">Нова кімната</h2>
                                <button onClick={() => setShowNewRoom(false)} className="text-slate-500 hover:text-white transition-colors"><X size={18} /></button>
                            </div>
                            <form onSubmit={handleCreateRoom} className="space-y-4">
                                <div>
                                    <label className="text-xs text-slate-400 font-medium mb-1.5 block">Назва *</label>
                                    <Input value={roomTitle} onChange={e => setRoomTitle(e.target.value)}
                                        placeholder="Наприклад: Дипломна, Маркетинг 2024..." autoFocus />
                                </div>
                                <div>
                                    <label className="text-xs text-slate-400 font-medium mb-1.5 block">Опис (необов'язково)</label>
                                    <Input value={roomDesc} onChange={e => setRoomDesc(e.target.value)}
                                        placeholder="Короткий опис..." />
                                </div>
                                <div className="flex gap-3 pt-2">
                                    <Button type="button" variant="ghost" onClick={() => setShowNewRoom(false)} className="flex-1">Скасувати</Button>
                                    <Button type="submit" className="flex-1" disabled={!roomTitle.trim() || roomCreating}>
                                        {roomCreating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                                        Створити
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-white">Мої документи</h1>
                        <p className="text-slate-400 text-sm mt-1">Завантажте PDF або URL для генерації контенту</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setShowNewRoom(true)}>
                            <FolderOpen size={15} /> Нова кімната
                        </Button>
                        <Badge variant="secondary" className="hidden sm:flex">
                            <Sparkles size={12} /> {docs.length} документів
                        </Badge>
                    </div>
                </div>

                {/* Upload Zone */}
                <Card className={cn(
                    'mb-8 transition-all duration-300 cursor-pointer group',
                    dragOver ? 'border-blue-500/60 bg-blue-500/10' : 'border-dashed hover:border-white/20'
                )}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => !urlMode && fileRef.current?.click()}
                >
                    <CardContent className="py-12 flex flex-col items-center text-center">
                        <div className={cn(
                            'w-16 h-16 rounded-2xl flex items-center justify-center mb-4 transition-all',
                            dragOver ? 'bg-blue-500/30 scale-110' : 'bg-white/5 group-hover:bg-white/10'
                        )}>
                            {uploading ? <Loader2 size={28} className="text-blue-400 animate-spin" />
                                : <Upload size={28} className={dragOver ? 'text-blue-400' : 'text-slate-400 group-hover:text-slate-300'} />}
                        </div>

                        {uploading ? (
                            <p className="text-white font-medium">Завантаження...</p>
                        ) : urlMode ? null : (
                            <>
                                <p className="text-white font-semibold mb-1">Перетягніть файл або натисніть</p>
                                <p className="text-slate-500 text-sm mb-4">PDF, DOCX, TXT · Максимум 50MB</p>
                                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                                    <Button size="sm" onClick={() => fileRef.current?.click()}>
                                        <Plus size={15} /> Вибрати файл
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => setUrlMode(true)}>
                                        <Globe size={15} /> З URL
                                    </Button>
                                </div>
                            </>
                        )}

                        {urlMode && (
                            <form onSubmit={handleUrlSubmit} className="w-full max-w-md space-y-3 mt-2"
                                onClick={(e) => e.stopPropagation()}>
                                <Input value={urlTitle} onChange={e => setUrlTitle(e.target.value)}
                                    placeholder="Назва документа (необов'язково)" />
                                <Input value={urlInput} onChange={e => setUrlInput(e.target.value)}
                                    placeholder="https://..." required type="url" />
                                <div className="flex gap-2">
                                    <Button type="submit" className="flex-1" disabled={uploading}>
                                        {uploading ? <Loader2 size={15} className="animate-spin" /> : <Globe size={15} />}
                                        Завантажити URL
                                    </Button>
                                    <Button type="button" variant="ghost" onClick={() => setUrlMode(false)}>Скасувати</Button>
                                </div>
                            </form>
                        )}
                    </CardContent>
                </Card>

                <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden"
                    onChange={e => e.target.files?.[0] && uploadFile(e.target.files[0])} />

                {/* Documents Grid */}
                {isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="h-40 rounded-2xl bg-white/3 animate-pulse" />
                        ))}
                    </div>
                ) : docs.length === 0 ? (
                    <div className="text-center py-20 text-slate-500">
                        <FileText size={48} className="mx-auto mb-4 opacity-30" />
                        <p className="font-medium">Немає документів</p>
                        <p className="text-sm mt-1">Завантажте перший документ, щоб почати</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                        {docs.map((doc) => {
                            const sc = statusConfig[doc.status] || statusConfig.pending
                            const Icon = sc.icon
                            return (
                                <Card key={doc.id}
                                    className="group hover:border-white/20 transition-all hover:-translate-y-0.5 cursor-pointer"
                                    onClick={() => doc.status === 'ready' && navigate(`/documents/${doc.id}`)}>
                                    <CardHeader className="pb-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                                {fileTypeIcon(doc.file_type)}
                                                <CardTitle className="text-sm truncate">{doc.title}</CardTitle>
                                            </div>
                                            <div className="flex items-center gap-1 flex-shrink-0">
                                                <Badge variant={sc.color as 'ready' | 'processing' | 'pending' | 'error'}>
                                                    <Icon size={10} className={doc.status === 'processing' ? 'animate-spin' : ''} />
                                                    {sc.label}
                                                </Badge>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="pb-4">
                                        {doc.status === 'processing' && (
                                            <div className="mb-3">
                                                <div className="flex items-center justify-between mb-1.5">
                                                    <span className="text-xs text-slate-400 truncate">{doc.processing_step || 'Обробляється...'}</span>
                                                    <span className="text-xs text-blue-400 font-medium">{doc.processing_progress}%</span>
                                                </div>
                                                <Progress value={doc.processing_progress} />
                                            </div>
                                        )}
                                        {doc.status === 'error' && (
                                            <p className="text-xs text-red-400 mb-3 truncate">{doc.error_message}</p>
                                        )}
                                        <div className="flex items-center justify-between">
                                            <div className="text-xs text-slate-500 space-x-2">
                                                {doc.total_chunks > 0 && <span>{doc.total_chunks} блоків</span>}
                                                {doc.language && <span>·</span>}
                                                {doc.language && <span>{doc.language.toUpperCase()}</span>}
                                                <span>·</span>
                                                <span>{new Date(doc.created_at).toLocaleDateString('uk')}</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                                {doc.status === 'ready' && (
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); navigate(`/documents/${doc.id}`) }}
                                                        className="flex items-center gap-1 text-xs text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity hover:text-blue-300"
                                                    >
                                                        Відкрити <ChevronRight size={12} />
                                                    </button>
                                                )}
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(doc.id) }}
                                                    className="text-slate-600 hover:text-red-400 transition-colors p-1 rounded-lg hover:bg-red-500/10 opacity-0 group-hover:opacity-100"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            )
                        })}
                    </div>
                )}
            </main>
        </div>
    )
}
