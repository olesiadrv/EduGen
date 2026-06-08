import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
    ArrowLeft, FileText, BookOpen, Brain, HelpCircle, ListChecks,
    Loader2, CheckCircle2, Settings2, ChevronDown, Sparkles, Globe
} from 'lucide-react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { documentsApi, generationApi } from '@/api/client'
import { useDocumentStatus, useGenerationStatus } from '@/hooks/usePolling'
import { cn } from '@/lib/utils'

const GEN_TYPES = [
    {
        id: 'summary',
        icon: BookOpen,
        label: 'Конспект',
        desc: 'Ієрархічний структурований конспект',
        info: {
            what: 'Система аналізує весь документ і складає ієрархічний конспект: заголовки → підрозділи → ключові тези. Фактично це стиснута версія лекції, де збережено всі важливі факти.',
            output: 'Назва документа, секції з підзаголовками, зведення по кожному розділу, ключові цитати, перелік ключових концепцій і передумов.',
            when: 'Коли потрібно швидко переглянути матеріал або підготуватися до іспиту.',
            note: '⚙️ Рівень Bloom і кількість питань не впливають на конспект.',
        }
    },
    {
        id: 'glossary',
        icon: FileText,
        label: 'Глосарій',
        desc: 'Терміни, визначення, формули',
        info: {
            what: 'AI сканує документ і витягує всі терміни, абревіатури, формули та іменовані концепції. Кожен термін отримує визначення, приклад, рівень складності та пov\'язані терміни.',
            output: 'Список термінів (basic / intermediate / advanced), формули у LaTeX-форматі, контекстне речення з тексту.',
            when: 'Для вивчення термінологічного апарату дисципліни або перед тестом.',
            note: '⚙️ Рівень Bloom і кількість питань не впливають на глосарій.',
        }
    },
    {
        id: 'mcq',
        icon: ListChecks,
        label: 'MCQ Тест',
        desc: 'Тест з вибором відповіді',
        info: {
            what: 'Генерує тест у форматі "одна правильна — три правдоподібних хибних". AI пояснює чому правильна відповідь є правильною, і чому кожна хибна — хибна.',
            output: 'Питання → 4 варіанти (A/B/C/D) → правильна відповідь → пояснення → підказка де у тексті знайти відповідь.',
            when: 'Самоперевірка, підготовка до тестового контролю.',
            note: '⚙️ Рівень Bloom визначає складність питань. Кількість питань — скільки їх буде у тесті.',
        }
    },
    {
        id: 'open_questions',
        icon: HelpCircle,
        label: 'Відкриті питання',
        desc: 'Відкриті питання з рубриками',
        info: {
            what: 'Генерує відкриті питання, на які не можна відповісти "так/ні". До кожного питання AI додає еталонну відповідь і рубрику оцінювання.',
            output: 'Питання → очікуваний обсяг відповіді → еталонна відповідь → ключові пункти → рубрика (повний/частковий/мінімальний бал) → підказки.',
            when: 'Для глибокого засвоєння матеріалу, підготовки до письмових іспитів або для викладачів.',
            note: '⚙️ Рівень Bloom суттєво впливає на характер питань. Кількість — скільки питань буде.',
        }
    },
]

const BLOOM_LABELS: Record<number, string> = {
    1: "Рівень 1 — Пам'ять",
    2: "Рівень 2 — Розуміння",
    3: "Рівень 3 — Застосування",
    4: "Рівень 4 — Аналіз",
    5: "Рівень 5 — Оцінка",
    6: "Рівень 6 — Створення",
}

const BLOOM_INFO: Record<number, { verbs: string[]; description: string; color: string }> = {
    1: { color: 'text-slate-400', description: 'Запам\'ятовування фактів. Питання на відтворення.', verbs: ['Визначте', 'Перелічіть', 'Назвіть', 'Вкажіть'] },
    2: { color: 'text-blue-400', description: 'Розуміння і пояснення ідей своїми словами.', verbs: ['Поясніть', 'Опишіть', 'Узагальніть', 'Класифікуйте'] },
    3: { color: 'text-cyan-400', description: 'Застосування знань у нових ситуаціях.', verbs: ['Використайте', 'Розрахуйте', 'Вирішіть', 'Продемонструйте'] },
    4: { color: 'text-violet-400', description: 'Порівняння, виділення відмінностей, структурний аналіз.', verbs: ['Порівняйте', 'Проаналізуйте', 'Розрізніть', 'Дослідіть'] },
    5: { color: 'text-amber-400', description: 'Обґрунтування рішень, критична оцінка.', verbs: ['Оцініть', 'Обґрунтуйте', 'Захистіть', 'Критикуйте'] },
    6: { color: 'text-rose-400', description: 'Розробка нового, синтез ідей, творчий рівень.', verbs: ['Розробіть', 'Запропонуйте', 'Створіть', 'Сформулюйте'] },
}


export default function DocumentDetailPage() {
    const { id } = useParams<{ id: string }>()
    const navigate = useNavigate()
    const [selectedType, setSelectedType] = useState('summary')
    const [bloomLevel, setBloomLevel] = useState(2)
    const [questionCount, setQuestionCount] = useState(10)
    const [sectionFilter, setSectionFilter] = useState('')
    const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
    const [showAdvanced, setShowAdvanced] = useState(false)

    const { data: doc, isLoading } = useQuery({
        queryKey: ['document', id],
        queryFn: () => documentsApi.get(id!).then(r => r.data),
        enabled: !!id,
    })

    const { data: statusData } = useDocumentStatus(
        doc?.status !== 'ready' ? id ?? null : null
    )
    const currentStatus = statusData?.status ?? doc?.status

    const { data: genStatus } = useGenerationStatus(activeSessionId)

    const generateMutation = useMutation({
        mutationFn: () => generationApi.create({
            document_id: id!,
            generation_type: selectedType,
            config: {
                bloom_level: bloomLevel,
                question_count: questionCount,
                section_filter: sectionFilter || undefined,
            },
        }),
        onSuccess: (res) => {
            setActiveSessionId(res.data.id)
        },
    })

    // Navigate to results when done
    if (genStatus?.status === 'ready' && activeSessionId) {
        navigate(`/results/${activeSessionId}`)
    }

    const fileTypeLabel: Record<string, string> = {
        pdf: 'PDF', docx: 'DOCX', txt: 'TXT', web: 'Web'
    }

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#0A0F1E]">
                <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-[#0A0F1E] p-6 lg:p-10">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="flex items-center gap-4 mb-8">
                    <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
                        <ArrowLeft size={18} />
                    </Button>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 flex-wrap">
                            <h1 className="text-xl font-bold text-white truncate">{doc?.title}</h1>
                            <Badge variant="secondary">{fileTypeLabel[doc?.file_type ?? 'pdf'] ?? 'PDF'}</Badge>
                            {doc?.language && (
                                <Badge variant="secondary">
                                    <Globe size={10} /> {doc.language.toUpperCase()}
                                </Badge>
                            )}
                        </div>
                        <p className="text-slate-400 text-sm mt-1">
                            {doc?.total_chunks ?? 0} блоків · {new Date(doc?.created_at ?? '').toLocaleDateString('uk')}
                        </p>
                    </div>
                </div>

                {/* Processing status if not ready */}
                {currentStatus !== 'ready' && (
                    <Card className="mb-8 border-blue-500/20 bg-blue-500/5">
                        <CardContent className="py-6">
                            <div className="flex items-center gap-3 mb-4">
                                <Loader2 size={20} className="text-blue-400 animate-spin" />
                                <div>
                                    <p className="text-white font-medium">Документ обробляється</p>
                                    <p className="text-slate-400 text-sm">{statusData?.processing_step || 'Зачекайте...'}</p>
                                </div>
                                <span className="ml-auto text-blue-400 font-bold text-lg">
                                    {statusData?.processing_progress ?? 0}%
                                </span>
                            </div>
                            <Progress value={statusData?.processing_progress ?? 0} />
                        </CardContent>
                    </Card>
                )}

                {currentStatus === 'ready' && (
                    <>
                        {/* Generation Type Selector */}
                        <div className="mb-6">
                            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                <Sparkles size={18} className="text-blue-400" />
                                Що генерувати?
                            </h2>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                {GEN_TYPES.map(({ id: typeId, icon: Icon, label, desc }) => (
                                    <button
                                        key={typeId}
                                        onClick={() => setSelectedType(typeId)}
                                        className={cn(
                                            'p-4 rounded-2xl border text-left transition-all',
                                            selectedType === typeId
                                                ? 'border-blue-500/60 bg-blue-500/15 shadow-lg shadow-blue-500/10'
                                                : 'border-white/10 bg-white/3 hover:bg-white/7 hover:border-white/20'
                                        )}
                                    >
                                        <Icon size={22} className={selectedType === typeId ? 'text-blue-400 mb-2' : 'text-slate-400 mb-2'} />
                                        <p className={cn('font-semibold text-sm', selectedType === typeId ? 'text-white' : 'text-slate-200')}>
                                            {label}
                                        </p>
                                        <p className="text-slate-500 text-xs mt-0.5 leading-tight">{desc}</p>
                                    </button>
                                ))}
                            </div>

                            {/* Info panel for selected type */}
                            {(() => {
                                const active = GEN_TYPES.find(t => t.id === selectedType)
                                if (!active) return null
                                return (
                                    <div className="mt-4 rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4 space-y-2 text-sm">
                                        <p className="text-white font-medium">{active.label} — що генерує AI?</p>
                                        <p className="text-slate-300 leading-relaxed">{active.info.what}</p>
                                        <div className="pt-2 space-y-1.5">
                                            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Результат містить</p>
                                            <p className="text-slate-400 text-xs leading-relaxed">{active.info.output}</p>
                                        </div>
                                        <div className="flex flex-wrap gap-3 pt-1">
                                            <p className="text-xs text-emerald-400">✓ Коли використовувати: {active.info.when}</p>
                                        </div>
                                        <p className="text-xs text-slate-500 border-t border-white/5 pt-2">{active.info.note}</p>
                                    </div>
                                )
                            })()}
                        </div>

                        {/* Config */}
                        <Card className="mb-6">
                            <CardHeader className="pb-3 cursor-pointer" onClick={() => setShowAdvanced(v => !v)}>
                                <div className="flex items-center justify-between">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <Settings2 size={16} className="text-slate-400" />
                                        Налаштування
                                    </CardTitle>
                                    <ChevronDown size={16} className={cn('text-slate-400 transition-transform', showAdvanced && 'rotate-180')} />
                                </div>
                                <CardDescription>Рівень Bloom: {BLOOM_LABELS[bloomLevel]} · {questionCount} питань</CardDescription>
                            </CardHeader>

                            {showAdvanced && (
                                <CardContent className="space-y-5 pt-0">
                                    {/* Bloom level */}
                                    <div>
                                        <label className="text-sm text-slate-300 font-medium mb-2 block">
                                            Рівень Bloom's Taxonomy — <span className="text-blue-400">{BLOOM_LABELS[bloomLevel]}</span>
                                        </label>
                                        <div className="flex gap-2 flex-wrap">
                                            {[1, 2, 3, 4, 5, 6].map(level => (
                                                <button
                                                    key={level}
                                                    onClick={() => setBloomLevel(level)}
                                                    className={cn(
                                                        'w-10 h-10 rounded-xl text-sm font-bold transition-all',
                                                        bloomLevel === level
                                                            ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                                                            : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white border border-white/10'
                                                    )}
                                                >
                                                    {level}
                                                </button>
                                            ))}
                                        </div>
                                        {/* Bloom description hint */}
                                        <div className="mt-3 rounded-xl bg-white/3 border border-white/8 px-4 py-3">
                                            <p className={cn('text-xs font-semibold mb-0.5', BLOOM_INFO[bloomLevel]?.color)}>
                                                {BLOOM_LABELS[bloomLevel]}
                                            </p>
                                            <p className="text-xs text-slate-400 leading-relaxed">{BLOOM_INFO[bloomLevel]?.description}</p>
                                            <p className="text-xs text-slate-600 mt-1">
                                                Дієслова: {BLOOM_INFO[bloomLevel]?.verbs.join(', ')}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Question count (for MCQ / open) */}
                                    {(selectedType === 'mcq' || selectedType === 'open_questions') && (
                                        <div>
                                            <label className="text-sm text-slate-300 font-medium mb-2 block">
                                                Кількість питань — <span className="text-blue-400">{questionCount}</span>
                                            </label>
                                            <input
                                                type="range" min={3} max={30} value={questionCount}
                                                onChange={e => setQuestionCount(Number(e.target.value))}
                                                className="w-full accent-blue-500"
                                            />
                                            <div className="flex justify-between text-xs text-slate-600 mt-1">
                                                <span>3</span><span>30</span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Section filter */}
                                    <div>
                                        <label className="text-sm text-slate-300 font-medium mb-2 block">
                                            Фільтр секції <span className="text-slate-500">(необов&apos;язково)</span>
                                        </label>
                                        <input
                                            value={sectionFilter} onChange={e => setSectionFilter(e.target.value)}
                                            placeholder="Наприклад: Розділ 3, Термінологія..."
                                            className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                                        />
                                    </div>
                                </CardContent>
                            )}
                        </Card>

                        {/* Generate Button */}
                        <div className="flex items-center gap-4">
                            <Button
                                className="h-12 px-8 text-base"
                                onClick={() => generateMutation.mutate()}
                                disabled={generateMutation.isPending || !!activeSessionId}
                            >
                                {generateMutation.isPending || activeSessionId ? (
                                    <>
                                        <Loader2 size={18} className="animate-spin" />
                                        Генерується...
                                    </>
                                ) : (
                                    <>
                                        <Brain size={18} />
                                        Генерувати {GEN_TYPES.find(t => t.id === selectedType)?.label}
                                    </>
                                )}
                            </Button>
                            {activeSessionId && (
                                <div className="flex items-center gap-2 text-slate-400 text-sm">
                                    <Loader2 size={14} className="animate-spin text-blue-400" />
                                    {genStatus?.status === 'processing' ? 'AI генерує...' : 'У черзі...'}
                                </div>
                            )}
                            {genStatus?.status === 'error' && (
                                <div className="flex items-center gap-2 text-red-400 text-sm">
                                    <CheckCircle2 size={14} />
                                    {genStatus.error_message || 'Помилка генерації'}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}
