import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    ChevronRight, BookOpen, FileText, ListChecks, HelpCircle,
    Loader2, FolderOpen, Sparkles, Trash2
} from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { generationApi, workspacesApi } from '@/api/client'
import { cn } from '@/lib/utils'

const typeConfig: Record<string, { icon: typeof BookOpen; label: string; color: string }> = {
    summary: { icon: BookOpen, label: 'Конспект', color: 'text-blue-400' },
    glossary: { icon: FileText, label: 'Глосарій', color: 'text-violet-400' },
    mcq: { icon: ListChecks, label: 'MCQ Тест', color: 'text-emerald-400' },
    open_questions: { icon: HelpCircle, label: 'Відкриті питання', color: 'text-cyan-400' },
}

type Workspace = {
    id: string; title: string; description: string
    documents_count: number; generations_count: number
    last_activity: string | null; created_at: string
}

type Session = {
    id: string; generation_type: string; status: string
    document_title: string; created_at: string; error_message: string
}


export default function HistoryPage() {
    const navigate = useNavigate()
    const qc = useQueryClient()
    const [activeView, setActiveView] = useState<'workspaces' | 'recent'>('workspaces')

    const { data: workspaces = [], isLoading: wsLoading } = useQuery<Workspace[]>({
        queryKey: ['workspaces'],
        queryFn: () => workspacesApi.list().then(r => r.data.results ?? r.data),
    })

    const { data: sessions = [], isLoading: sessLoading } = useQuery<Session[]>({
        queryKey: ['sessions'],
        queryFn: () => generationApi.list().then(r => r.data.results ?? r.data),
        enabled: activeView === 'recent',
    })

    const deleteWorkspace = useMutation({
        mutationFn: (id: string) => workspacesApi.delete(id),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['workspaces'] }),
    })

    const isLoading = wsLoading || (activeView === 'recent' && sessLoading)

    return (
        <div className="min-h-screen bg-[#0A0F1E] p-6 lg:p-10">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-2xl font-bold text-white">Мої кімнати</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Групуйте документи по темах і генеруйте контент</p>
                </div>

                {/* View switcher */}
                <div className="flex gap-1 mb-6 p-1 rounded-xl bg-white/3 border border-white/8 w-fit">
                    {(['workspaces', 'recent'] as const).map(view => (
                        <button key={view} onClick={() => setActiveView(view)}
                            className={cn(
                                'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                                activeView === view
                                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                                    : 'text-slate-400 hover:text-white'
                            )}>
                            {view === 'workspaces' ? 'Кімнати' : 'Всі генерації'}
                        </button>
                    ))}
                </div>

                {isLoading ? (
                    <div className="flex justify-center py-20">
                        <Loader2 className="text-blue-400 animate-spin" size={32} />
                    </div>
                ) : activeView === 'workspaces' ? (
                    /* ── WORKSPACES ── */
                    workspaces.length === 0 ? (
                        <div className="text-center py-20 text-slate-500">
                            <FolderOpen size={48} className="mx-auto mb-4 opacity-30" />
                            <p className="font-medium">Ще немає кімнат</p>
                            <p className="text-sm mt-1">Натисніть «Нова кімната» на Головній сторінці</p>
                            <Button className="mt-6" onClick={() => navigate('/dashboard')}>На дашборд</Button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {workspaces.map((ws) => (
                                <Card key={ws.id}
                                    className="group cursor-pointer hover:border-blue-500/30 hover:-translate-y-0.5 transition-all"
                                    onClick={() => navigate(`/workspaces/${ws.id}`)}>
                                    <CardContent className="pt-5 pb-4">
                                        <div className="flex items-start justify-between mb-4">
                                            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 border border-blue-500/20 flex items-center justify-center">
                                                <FolderOpen size={18} className="text-blue-300" />
                                            </div>
                                            <button
                                                onClick={e => { e.stopPropagation(); deleteWorkspace.mutate(ws.id) }}
                                                className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-600 hover:text-red-400 p-1 rounded-lg hover:bg-red-500/10"
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                        <p className="text-white font-semibold text-sm mb-1 truncate">{ws.title}</p>
                                        {ws.description && (
                                            <p className="text-slate-500 text-xs mb-3 line-clamp-2">{ws.description}</p>
                                        )}
                                        <div className="flex items-center gap-3 mt-3">
                                            <span className="text-xs text-slate-500 flex items-center gap-1">
                                                <FileText size={11} /> {ws.documents_count} джерел
                                            </span>
                                            <span className="text-xs text-slate-500 flex items-center gap-1">
                                                <Sparkles size={11} /> {ws.generations_count} генерацій
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/5">
                                            <span className="text-xs text-slate-600">
                                                {ws.last_activity
                                                    ? new Date(ws.last_activity).toLocaleDateString('uk')
                                                    : new Date(ws.created_at).toLocaleDateString('uk')}
                                            </span>
                                            <ChevronRight size={14} className="text-slate-600 group-hover:text-blue-400 transition-colors" />
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )
                ) : (
                    /* ── RECENT GENERATIONS ── */
                    sessions.length === 0 ? (
                        <div className="text-center py-20 text-slate-500">
                            <Sparkles size={48} className="mx-auto mb-4 opacity-30" />
                            <p className="font-medium">Немає генерацій</p>
                            <p className="text-sm mt-1">Генерації з'являться тут після того, як ви їх запустите</p>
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
                                                <div className="flex items-center gap-2 mb-1">
                                                    <Badge variant="secondary" className="text-xs">{tc?.label}</Badge>
                                                    <Badge variant={session.status as 'ready' | 'processing' | 'error' | 'pending'} className="text-xs">
                                                        {session.status === 'ready' ? 'Готово' :
                                                            session.status === 'processing' ? 'Генерується' :
                                                                session.status === 'error' ? 'Помилка' : 'Очікує'}
                                                    </Badge>
                                                </div>
                                                <p className="text-white font-medium text-sm truncate">{session.document_title}</p>
                                                {session.error_message && (
                                                    <p className="text-red-400 text-xs truncate mt-0.5">{session.error_message}</p>
                                                )}
                                            </div>
                                            <div className="text-right flex-shrink-0">
                                                <p className="text-slate-500 text-xs">
                                                    {new Date(session.created_at).toLocaleDateString('uk')}
                                                </p>
                                                {session.status === 'ready' && (
                                                    <ChevronRight size={16} className="text-slate-500 group-hover:text-slate-300 transition-colors ml-auto mt-1" />
                                                )}
                                            </div>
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
