import { useState, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
    ArrowLeft, BookOpen, FileText, ListChecks, HelpCircle, Loader2,
    CheckCircle2, AlertCircle, Clock, Upload, Globe, Plus, Trash2,
    ChevronRight, Sparkles, FolderOpen
} from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Input } from '@/components/ui/input'
import { workspacesApi, documentsApi } from '@/api/client'
import { cn } from '@/lib/utils'

type WorkspaceDoc = {
    id: string; title: string; file_type: string; status: string
    total_chunks: number; processing_progress: number; processing_step: string
    error_message: string; created_at: string; language: string
}

type WorkspaceSession = {
    id: string; generation_type: string; status: string
    document_id: string; document_title: string; created_at: string
}

type WorkspaceDetail = {
    id: string; title: string; description: string
    documents: WorkspaceDoc[]
    sessions: WorkspaceSession[]
    documents_count: number; generations_count: number
    created_at: string; updated_at: string
}

const statusConfig: Record<string, { icon: typeof CheckCircle2; color: string; label: string }> = {
    ready: { icon: CheckCircle2, color: 'ready', label: 'Готово' },
    processing: { icon: Loader2, color: 'processing', label: 'Обробляється' },
    pending: { icon: Clock, color: 'pending', label: 'Очікує' },
    error: { icon: AlertCircle, color: 'error', label: 'Помилка' },
}

const typeConfig: Record<string, { icon: typeof BookOpen; label: string; color: string }> = {
    summary: { icon: BookOpen, label: 'Конспект', color: 'text-blue-400' },
    glossary: { icon: FileText, label: 'Глосарій', color: 'text-violet-400' },
    mcq: { icon: ListChecks, label: 'MCQ Тест', color: 'text-emerald-400' },
    open_questions: { icon: HelpCircle, label: 'Відкриті питання', color: 'text-cyan-400' },
}

export default function WorkspacePage() {
    const { id } = useParams<{ id: string }>()
    const navigate = useNavigate()
    const qc = useQueryClient()
    const fileRef = useRef<HTMLInputElement>(null)
    const [dragOver, setDragOver] = useState(false)
    const [urlMode, setUrlMode] = useState(false)
    const [urlInput, setUrlInput] = useState('')
    const [urlTitle, setUrlTitle] = useState('')
    const [uploading, setUploading] = useState(false)
    const [activeTab, setActiveTab] = useState<'docs' | 'generations'>('docs')

    const { data: workspace, isLoading } = useQuery<WorkspaceDetail>({
        queryKey: ['workspace', id],
        queryFn: () => workspacesApi.get(id!).then(r => r.data),
        enabled: !!id,
        refetchInterval: (q) => {
            const data = q.state.data as WorkspaceDetail | undefined
            const hasActive = data?.documents.some(
                d => d.status === 'processing' || d.status === 'pending'
            )
            return hasActive ? 3000 : false
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (docId: string) => documentsApi.delete(docId),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['workspace', id] }),
    })

    const uploadFile = useCallback(async (file: File) => {
        setUploading(true)
        const fd = new FormData()
        fd.append('file', file)
        fd.append('title', file.name.replace(/\.[^.]+$/, ''))
        fd.append('workspace_id', id!)
        try {
            await documentsApi.upload(fd)
            qc.invalidateQueries({ queryKey: ['workspace', id] })
        } catch {/* handled */ } finally { setUploading(false) }
    }, [id, qc])

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault(); setDragOver(false)
        const files = Array.from(e.dataTransfer.files)
        files.forEach(f => uploadFile(f))
    }, [uploadFile])

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files ?? [])
        files.forEach(f => uploadFile(f))
        e.target.value = ''
    }

    const handleUrlSubmit = async (e: React.FormEvent) => {
        e.preventDefault(); setUploading(true)
        try {
            await documentsApi.fromUrl({ title: urlTitle || urlInput, url: urlInput, workspace_id: id } as never)
            qc.invalidateQueries({ queryKey: ['workspace', id] })
            setUrlInput(''); setUrlTitle(''); setUrlMode(false)
        } catch {/* handled */ } finally { setUploading(false) }
    }

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#0A0F1E]">
                <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
            </div>
        )
    }

    const docs = workspace?.documents ?? []
    const sessions = workspace?.sessions ?? []

    return (
        <div className="min-h-screen bg-[#0A0F1E] p-6 lg:p-10">
            <div className="max-w-5xl mx-auto">
                {/* Header */}
                <div className="flex items-start gap-4 mb-8">
                    <Button variant="ghost" size="icon" onClick={() => navigate('/history')}>
                        <ArrowLeft size={18} />
                    </Button>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 flex-wrap mb-1">
                            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500/30 to-violet-500/30 flex items-center justify-center">
                                <FolderOpen size={16} className="text-blue-300" />
                            </div>
                            <h1 className="text-xl font-bold text-white">{workspace?.title}</h1>
                        </div>
                        <p className="text-slate-400 text-sm ml-11">
                            {docs.length} документів · {sessions.length} генерацій
                        </p>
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
                    <CardContent className="py-8 flex flex-col items-center text-center">
                        <div className={cn(
                            'w-12 h-12 rounded-2xl flex items-center justify-center mb-3 transition-all',
                            dragOver ? 'bg-blue-500/30 scale-110' : 'bg-white/5 group-hover:bg-white/10'
                        )}>
                            {uploading ? <Loader2 size={22} className="text-blue-400 animate-spin" />
                                : <Upload size={22} className={dragOver ? 'text-blue-400' : 'text-slate-400'} />}
                        </div>

                        {uploading ? (
                            <p className="text-white font-medium text-sm">Завантаження...</p>
                        ) : urlMode ? null : (
                            <>
                                <p className="text-white font-semibold text-sm mb-1">
                                    Додати джерела до кімнати
                                </p>
                                <p className="text-slate-500 text-xs mb-4">
                                    Перетягніть кілька файлів одночасно або виберіть вручну
                                </p>
                                <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                                    <Button size="sm" onClick={() => fileRef.current?.click()}>
                                        <Plus size={14} /> Вибрати файли
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => setUrlMode(true)}>
                                        <Globe size={14} /> З URL
                                    </Button>
                                </div>
                            </>
                        )}

                        {urlMode && (
                            <form onSubmit={handleUrlSubmit} className="w-full max-w-md space-y-3 mt-2"
                                onClick={e => e.stopPropagation()}>
                                <Input value={urlTitle} onChange={e => setUrlTitle(e.target.value)}
                                    placeholder="Назва (необов'язково)" />
                                <Input value={urlInput} onChange={e => setUrlInput(e.target.value)}
                                    placeholder="https://..." required type="url" />
                                <div className="flex gap-2">
                                    <Button type="submit" className="flex-1" disabled={uploading}>
                                        {uploading ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />}
                                        Завантажити URL
                                    </Button>
                                    <Button type="button" variant="ghost" onClick={() => setUrlMode(false)}>Скасувати</Button>
                                </div>
                            </form>
                        )}
                    </CardContent>
                </Card>
                <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" multiple className="hidden"
                    onChange={handleFileChange} />

                {/* Tabs */}
                <div className="flex gap-1 mb-6 p-1 rounded-xl bg-white/3 border border-white/8 w-fit">
                    {([['docs', 'Документи'], ['generations', 'Генерації']] as const).map(([tab, label]) => (
                        <button key={tab} onClick={() => setActiveTab(tab)}
                            className={cn(
                                'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                                activeTab === tab
                                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                    : 'text-slate-400 hover:text-white'
                            )}
                        >
                            {label}
                            <span className="ml-1.5 text-xs opacity-60">
                                {tab === 'docs' ? docs.length : sessions.length}
                            </span>
                        </button>
                    ))}
                </div>

                {/* Documents Tab */}
                {activeTab === 'docs' && (
                    docs.length === 0 ? (
                        <div className="text-center py-16 text-slate-500">
                            <FileText size={40} className="mx-auto mb-4 opacity-30" />
                            <p>Ще немає документів. Завантажте перший!</p>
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
                                                    {doc.file_type === 'web'
                                                        ? <Globe size={16} className="text-cyan-400" />
                                                        : <FileText size={16} className="text-blue-400" />}
                                                    <CardTitle className="text-sm truncate">{doc.title}</CardTitle>
                                                </div>
                                                <Badge variant={sc.color as 'ready' | 'processing' | 'pending' | 'error'}>
                                                    <Icon size={10} className={doc.status === 'processing' ? 'animate-spin' : ''} />
                                                    {sc.label}
                                                </Badge>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="pb-4">
                                            {doc.status === 'processing' && (
                                                <div className="mb-3">
                                                    <div className="flex justify-between mb-1.5">
                                                        <span className="text-xs text-slate-400 truncate">{doc.processing_step}</span>
                                                        <span className="text-xs text-blue-400">{doc.processing_progress}%</span>
                                                    </div>
                                                    <Progress value={doc.processing_progress} />
                                                </div>
                                            )}
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs text-slate-600">
                                                    {new Date(doc.created_at).toLocaleDateString('uk')}
                                                </span>
                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    {doc.status === 'ready' && (
                                                        <button onClick={e => { e.stopPropagation(); navigate(`/documents/${doc.id}`) }}
                                                            className="text-xs text-blue-400 flex items-center gap-1 hover:text-blue-300">
                                                            Відкрити <ChevronRight size={12} />
                                                        </button>
                                                    )}
                                                    <button onClick={e => { e.stopPropagation(); deleteMutation.mutate(doc.id) }}
                                                        className="text-slate-600 hover:text-red-400 transition-colors p-1 rounded-lg hover:bg-red-500/10">
                                                        <Trash2 size={13} />
                                                    </button>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                )
                            })}
                        </div>
                    )
                )}

                {/* Generations Tab */}
                {activeTab === 'generations' && (
                    sessions.length === 0 ? (
                        <div className="text-center py-16 text-slate-500">
                            <Sparkles size={40} className="mx-auto mb-4 opacity-30" />
                            <p>Ще немає генерацій.</p>
                            <p className="text-sm mt-1">Відкрийте документ і натисніть «Генерувати»</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {sessions.map((session) => {
                                const tc = typeConfig[session.generation_type]
                                const Icon = tc?.icon ?? BookOpen
                                return (
                                    <Card key={session.id}
                                        className={cn(
                                            'group transition-all hover:border-white/20',
                                            session.status === 'ready' && 'cursor-pointer hover:-translate-y-0.5'
                                        )}
                                        onClick={() => session.status === 'ready' && navigate(`/results/${session.id}`)}>
                                        <CardContent className="py-4 flex items-center gap-4">
                                            <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center flex-shrink-0">
                                                <Icon size={18} className={tc?.color ?? 'text-slate-400'} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                                    <Badge variant="secondary" className="text-xs">{tc?.label}</Badge>
                                                    <span className="text-xs text-slate-500">·</span>
                                                    <span className="text-xs text-slate-500 truncate">{session.document_title}</span>
                                                </div>
                                                <p className="text-slate-400 text-xs">
                                                    {new Date(session.created_at).toLocaleDateString('uk', {
                                                        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                                                    })}
                                                </p>
                                            </div>
                                            {session.status === 'ready' && (
                                                <ChevronRight size={16} className="text-slate-500 group-hover:text-slate-300 transition-colors" />
                                            )}
                                        </CardContent>
                                    </Card>
                                )
                            })}
                        </div>
                    )
                )}
            </div>
        </div>
    )
}
