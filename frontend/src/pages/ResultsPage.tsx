import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
    ArrowLeft, Download, BookOpen, FileText, CheckCircle2, XCircle,
    ChevronRight, Award, RotateCcw, Loader2, Sparkles, Globe, HelpCircle
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { generationApi, exportApi } from '@/api/client'
import { cn } from '@/lib/utils'

// ============================================================
// Types
// ============================================================
type MCQQuestion = {
    id: number; question: string
    options: { A: string; B: string; C: string; D: string }
    correct_answer: 'A' | 'B' | 'C' | 'D'
    explanation: string
    bloom_level: number
}

type OpenQuestion = {
    id: number; question: string; bloom_verb: string
    expected_length: string; sample_answer: string
    key_points_required: string[]; hints: string[]
    rubric: { full_marks: string; partial_marks: string; minimal_marks: string }
}

type GlossaryTerm = {
    term: string; definition: string; difficulty: string
    example?: string; formula?: string; related_terms?: string[]
    context?: string; page_reference?: number
}

// ============================================================
// Downloader utility
// ============================================================
function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = filename; a.click()
    URL.revokeObjectURL(url)
}

// ============================================================
// Summary Tab
// ============================================================
function SummaryTab({ content }: { content: Record<string, unknown> }) {
    const [openSections, setOpenSections] = useState<Set<number>>(new Set([0]))
    const sections = (content?.sections ?? []) as Array<{
        heading: string; summary: string
        subsections?: Array<{ heading: string; content: string; key_points?: string[] }>
        key_quotes?: string[]
    }>
    const keyConcepts = ((content.overall_key_concepts ?? []) as string[])
    const prerequisites = ((content.prerequisites ?? []) as string[])

    const toggleSection = (i: number) => {
        setOpenSections(prev => {
            const next = new Set(prev)
            next.has(i) ? next.delete(i) : next.add(i)
            return next
        })
    }

    return (
        <div className="space-y-6">
            {/* Meta hero card */}
            <Card className="border-blue-500/20 bg-gradient-to-br from-blue-950/30 to-violet-950/20 overflow-hidden">
                <CardContent className="py-6">
                    <div className="flex flex-wrap gap-6 items-start">
                        {content.reading_time_minutes != null && (
                            <div className="flex items-center gap-3">
                                <div className="w-14 h-14 rounded-2xl bg-blue-500/20 flex flex-col items-center justify-center">
                                    <span className="text-2xl font-bold text-blue-300 leading-none">{content.reading_time_minutes as number}</span>
                                    <span className="text-xs text-slate-500 mt-0.5">хв</span>
                                </div>
                                <div>
                                    <p className="text-white font-medium text-sm">Час читання</p>
                                    <p className="text-slate-500 text-xs">повний обсяг</p>
                                </div>
                            </div>
                        )}
                        {keyConcepts.length > 0 && (
                            <div className="flex-1 min-w-0">
                                <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-2">Ключові концепції</p>
                                <div className="flex flex-wrap gap-1.5">
                                    {keyConcepts.map((c: string) => (
                                        <span key={c} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-300 hover:border-blue-500/40 hover:text-white transition-all cursor-default">
                                            {c}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    {prerequisites.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-white/5">
                            <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-2">Передумови знань</p>
                            <div className="flex flex-wrap gap-1.5">
                                {prerequisites.map((p: string) => (
                                    <span key={p} className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
                                        {p}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Table of contents */}
            {sections.length > 1 && (
                <div className="rounded-2xl border border-white/8 bg-white/3 p-4">
                    <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-3">Зміст</p>
                    <ol className="space-y-1.5">
                        {sections.map((s, i) => (
                            <li key={i}>
                                <button
                                    onClick={() => { toggleSection(i); document.getElementById(`section-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
                                    className="flex items-center gap-2 text-sm text-slate-400 hover:text-blue-300 transition-colors w-full text-left"
                                >
                                    <span className="w-5 h-5 rounded-md bg-blue-500/20 text-blue-400 text-xs flex items-center justify-center font-bold flex-shrink-0">{i + 1}</span>
                                    {s.heading}
                                </button>
                            </li>
                        ))}
                    </ol>
                </div>
            )}

            {/* Sections */}
            {sections.map((section, si) => {
                const isOpen = openSections.has(si)
                return (
                    <div key={si} id={`section-${si}`} className="rounded-2xl border border-white/10 bg-white/2 overflow-hidden">
                        {/* Section header — clickable to expand/collapse */}
                        <button
                            className="w-full flex items-start gap-4 p-5 text-left hover:bg-white/3 transition-colors"
                            onClick={() => toggleSection(si)}
                        >
                            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500/30 to-violet-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <span className="text-sm font-bold text-blue-300">{si + 1}</span>
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="font-semibold text-white text-base leading-tight">{section.heading}</p>
                                <p className="text-slate-400 text-sm mt-1.5 leading-relaxed">{section.summary}</p>
                            </div>
                            <ChevronRight size={16} className={cn('text-slate-500 flex-shrink-0 mt-1 transition-transform', isOpen && 'rotate-90')} />
                        </button>

                        {/* Expanded content */}
                        {isOpen && (
                            <div className="px-5 pb-5 space-y-5 border-t border-white/5 pt-5">
                                {section.subsections?.map((sub, si2) => (
                                    <div key={si2} className="rounded-xl border border-white/8 bg-white/3 p-4">
                                        <p className="font-semibold text-white text-sm mb-2 flex items-center gap-2">
                                            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 flex-shrink-0" />
                                            {sub.heading}
                                        </p>
                                        <p className="text-slate-300 text-sm leading-relaxed mb-3">{sub.content}</p>
                                        {(sub.key_points ?? []).length > 0 && (
                                            <ul className="space-y-1.5">
                                                {(sub.key_points ?? []).map((kp, kpi) => (
                                                    <li key={kpi} className="flex items-start gap-2.5 text-sm text-slate-300">
                                                        <span className="w-4 h-4 rounded-md bg-blue-500/20 text-blue-400 text-xs flex items-center justify-center font-bold flex-shrink-0 mt-0.5">
                                                            {kpi + 1}
                                                        </span>
                                                        {kp}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                ))}

                                {(section.key_quotes ?? []).length > 0 && (
                                    <div className="space-y-3">
                                        <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold">Ключові цитати</p>
                                        {(section.key_quotes ?? []).map((q, qi) => (
                                            <blockquote key={qi} className="border-l-4 border-blue-500/50 pl-4 py-1 text-slate-200 text-sm italic leading-relaxed bg-blue-500/5 rounded-r-xl pr-4">
                                                &ldquo;{q}&rdquo;
                                            </blockquote>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )
            })}
        </div>
    )
}


// ============================================================
// Glossary Tab
// ============================================================
const difficultyConfig: Record<string, string> = {
    basic: 'bg-emerald-500/15 text-emerald-300',
    intermediate: 'bg-yellow-500/15 text-yellow-300',
    advanced: 'bg-red-500/15 text-red-300',
}

function GlossaryTab({ content }: { content: Record<string, unknown> }) {
    const [search, setSearch] = useState('')
    const terms = ((content?.terms ?? []) as GlossaryTerm[]).filter(t =>
        t.term.toLowerCase().includes(search.toLowerCase()) ||
        t.definition.toLowerCase().includes(search.toLowerCase())
    )

    return (
        <div className="space-y-4">
            {/* Stats + Search */}
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <Badge variant="secondary" className="text-sm">
                    <FileText size={12} /> {(content.terms as GlossaryTerm[])?.length ?? 0} термінів
                </Badge>
                <input
                    value={search} onChange={e => setSearch(e.target.value)}
                    placeholder="Пошук термінів..."
                    className="w-full sm:w-64 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
            </div>

            {/* Formulas */}
            {((content?.formulas ?? []) as Array<{ name: string; latex: string; description: string }>).length > 0 && (
                <Card className="border-violet-500/20 bg-violet-500/5">
                    <CardHeader className="py-3">
                        <CardTitle className="text-sm flex items-center gap-2">
                            <Sparkles size={14} className="text-violet-400" />
                            Формули
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0 space-y-2">
                        {((content.formulas ?? []) as Array<{ name: string; latex: string; description: string }>).map((f, i) => (
                            <div key={i} className="p-3 rounded-xl bg-white/3 border border-white/5">
                                <p className="text-violet-300 font-mono font-bold text-sm">{f.name}</p>
                                <p className="text-white font-mono bg-black/30 px-3 py-1.5 rounded-lg text-sm mt-1 my-1">{f.latex}</p>
                                <p className="text-slate-400 text-xs">{f.description}</p>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}

            {/* Terms grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {terms.map((term) => (
                    <Card key={term.term} className="hover:border-white/20 transition-all">
                        <CardContent className="py-4">
                            <div className="flex items-start justify-between gap-2 mb-2">
                                <p className="font-semibold text-white">{term.term}</p>
                                <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0', difficultyConfig[term.difficulty ?? 'basic'])}>
                                    {term.difficulty}
                                </span>
                            </div>
                            <p className="text-slate-300 text-sm leading-relaxed mb-2">{term.definition}</p>
                            {term.example && (
                                <p className="text-slate-500 text-xs italic">Приклад: {term.example}</p>
                            )}
                            {term.page_reference && (
                                <p className="text-slate-600 text-xs mt-1">Стор. {term.page_reference}</p>
                            )}
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    )
}

// ============================================================
// MCQ Quiz Player
// ============================================================
function MCQPlayer({ questions }: { questions: MCQQuestion[] }) {
    const [current, setCurrent] = useState(0)
    const [selected, setSelected] = useState<Record<number, string>>({})
    const [showResult, setShowResult] = useState(false)
    const q = questions[current]
    const isAnswered = !!selected[current]
    const isCorrect = selected[current] === q?.correct_answer

    const score = Object.entries(selected).filter(
        ([idx, ans]) => questions[Number(idx)]?.correct_answer === ans
    ).length

    if (showResult) {
        const pct = Math.round((score / questions.length) * 100)
        return (
            <div className="flex flex-col items-center py-12 text-center animate-fade-in">
                <div className={cn(
                    'w-24 h-24 rounded-full flex items-center justify-center mb-6 shadow-2xl',
                    pct >= 70 ? 'bg-emerald-500/20 shadow-emerald-500/20' : 'bg-yellow-500/20 shadow-yellow-500/20'
                )}>
                    <Award size={40} className={pct >= 70 ? 'text-emerald-400' : 'text-yellow-400'} />
                </div>
                <h2 className="text-3xl font-bold text-white mb-2">{pct}%</h2>
                <p className="text-slate-400 text-lg mb-1">{score} з {questions.length} правильних</p>
                <p className="text-slate-500 text-sm mb-8">
                    {pct >= 80 ? '🎉 Відмінно! Ви чудово засвоїли матеріал.' :
                        pct >= 60 ? '👍 Добре! Ще трохи практики.' :
                            '📚 Варто повторити матеріал.'}
                </p>
                <Button onClick={() => { setCurrent(0); setSelected({}); setShowResult(false) }}>
                    <RotateCcw size={16} /> Пройти ще раз
                </Button>
            </div>
        )
    }

    return (
        <div className="max-w-2xl mx-auto">
            {/* Progress header */}
            <div className="flex items-center justify-between mb-4">
                <span className="text-slate-400 text-sm">Питання {current + 1} / {questions.length}</span>
                <div className="flex gap-1">
                    {questions.map((_, i) => (
                        <div key={i} className={cn(
                            'w-2 h-2 rounded-full transition-all',
                            i === current ? 'bg-blue-400 w-4' :
                                selected[i] === questions[i]?.correct_answer ? 'bg-emerald-400' :
                                    selected[i] ? 'bg-red-400' : 'bg-white/10'
                        )} />
                    ))}
                </div>
                <Badge variant="secondary">{Object.keys(selected).length} / {questions.length}</Badge>
            </div>

            {/* Question card — glassmorphism */}
            <div className="relative rounded-3xl overflow-hidden mb-6">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-600/10 via-violet-600/10 to-transparent" />
                <div className="relative p-6 lg:p-8 backdrop-blur-sm border border-white/10 rounded-3xl">
                    {q.bloom_level && (
                        <Badge variant="secondary" className="mb-4 text-xs">Bloom L{q.bloom_level}</Badge>
                    )}
                    <h3 className="text-lg font-semibold text-white leading-relaxed">{q.question}</h3>
                </div>
            </div>

            {/* Options */}
            <div className="grid grid-cols-1 gap-3 mb-6">
                {Object.entries(q.options).map(([letter, text]) => {
                    const ans = selected[current]
                    const isSelected = ans === letter
                    const isRight = letter === q.correct_answer
                    const showFeedback = isAnswered

                    return (
                        <button
                            key={letter}
                            disabled={isAnswered}
                            onClick={() => setSelected(s => ({ ...s, [current]: letter }))}
                            className={cn(
                                'w-full text-left p-4 rounded-2xl border transition-all flex items-start gap-3',
                                !showFeedback && 'border-white/10 bg-white/3 hover:bg-white/8 hover:border-white/20',
                                showFeedback && isRight && 'border-emerald-500/60 bg-emerald-500/10',
                                showFeedback && isSelected && !isRight && 'border-red-500/60 bg-red-500/10',
                                showFeedback && !isSelected && !isRight && 'border-white/5 bg-white/1 opacity-50',
                            )}
                        >
                            <span className={cn(
                                'w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5',
                                !showFeedback && 'bg-white/10 text-slate-300',
                                showFeedback && isRight && 'bg-emerald-500 text-white',
                                showFeedback && isSelected && !isRight && 'bg-red-500 text-white',
                                showFeedback && !isSelected && !isRight && 'bg-white/5 text-slate-500',
                            )}>
                                {showFeedback && isRight ? <CheckCircle2 size={14} /> :
                                    showFeedback && isSelected && !isRight ? <XCircle size={14} /> : letter}
                            </span>
                            <span className={cn(
                                'text-sm leading-relaxed',
                                showFeedback && isRight ? 'text-emerald-300 font-medium' :
                                    showFeedback && isSelected && !isRight ? 'text-red-300' :
                                        'text-slate-200'
                            )}>
                                {text}
                            </span>
                        </button>
                    )
                })}
            </div>

            {/* Explanation */}
            {isAnswered && (
                <div className={cn(
                    'p-4 rounded-2xl mb-6 border animate-fade-in',
                    isCorrect ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-amber-500/10 border-amber-500/30'
                )}>
                    <p className={cn('text-sm font-medium mb-1', isCorrect ? 'text-emerald-300' : 'text-amber-300')}>
                        {isCorrect ? '✓ Правильно!' : `✗ Правильна відповідь: ${q.correct_answer}`}
                    </p>
                    <p className="text-slate-300 text-sm leading-relaxed">{q.explanation}</p>
                </div>
            )}

            {/* Navigation */}
            <div className="flex gap-3">
                <Button variant="outline" onClick={() => setCurrent(c => c - 1)} disabled={current === 0}
                    className="flex-1">← Назад</Button>
                {current < questions.length - 1 ? (
                    <Button onClick={() => setCurrent(c => c + 1)} disabled={!isAnswered} className="flex-1">
                        Далі →
                    </Button>
                ) : (
                    <Button onClick={() => setShowResult(true)} disabled={!isAnswered} className="flex-1">
                        <Award size={16} /> Результати
                    </Button>
                )}
            </div>
        </div>
    )
}

// ============================================================
// Open Questions Tab
// ============================================================
function OpenQuestionsTab({ questions }: { questions: OpenQuestion[] }) {
    const [expanded, setExpanded] = useState<number | null>(null)

    return (
        <div className="space-y-4">
            {questions.map((q) => (
                <Card key={q.id} className={cn(
                    'transition-all cursor-pointer hover:border-white/20',
                    expanded === q.id && 'border-blue-500/30'
                )}>
                    <CardHeader className="py-4" onClick={() => setExpanded(expanded === q.id ? null : q.id)}>
                        <div className="flex items-start gap-3">
                            <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center flex-shrink-0 font-bold text-sm text-slate-300">
                                {q.id}
                            </div>
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                    <Badge variant="secondary" className="text-xs">{q.bloom_verb}</Badge>
                                    <Badge variant="secondary" className="text-xs">{q.expected_length}</Badge>
                                </div>
                                <p className="text-white font-medium leading-relaxed">{q.question}</p>
                            </div>
                            <ChevronRight size={16} className={cn('text-slate-500 transition-transform flex-shrink-0 mt-1',
                                expanded === q.id && 'rotate-90')} />
                        </div>
                    </CardHeader>

                    {expanded === q.id && (
                        <CardContent className="pt-0 space-y-4 animate-fade-in border-t border-white/5">
                            <div className="mt-4 p-4 rounded-xl bg-blue-500/5 border border-blue-500/20">
                                <p className="text-xs text-blue-400 font-semibold mb-2">📝 Зразок відповіді</p>
                                <p className="text-slate-200 text-sm leading-relaxed">{q.sample_answer}</p>
                            </div>

                            {q.key_points_required?.length > 0 && (
                                <div>
                                    <p className="text-xs text-slate-500 font-semibold mb-2 uppercase tracking-widest">Ключові пункти</p>
                                    <ul className="space-y-1">
                                        {q.key_points_required.map((kp, i) => (
                                            <li key={i} className="flex items-center gap-2 text-sm text-slate-300">
                                                <CheckCircle2 size={14} className="text-emerald-400 flex-shrink-0" />
                                                {kp}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {q.rubric && (
                                <div>
                                    <p className="text-xs text-slate-500 font-semibold mb-2 uppercase tracking-widest">Рубрика оцінювання</p>
                                    <div className="space-y-1.5">
                                        {[
                                            { label: '100%', desc: q.rubric.full_marks, color: 'text-emerald-400' },
                                            { label: '50-75%', desc: q.rubric.partial_marks, color: 'text-yellow-400' },
                                            { label: '25-49%', desc: q.rubric.minimal_marks, color: 'text-orange-400' },
                                        ].map(({ label, desc, color }) => (
                                            <div key={label} className="flex gap-3 text-sm">
                                                <span className={cn('font-bold w-14 flex-shrink-0', color)}>{label}</span>
                                                <span className="text-slate-400">{desc}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {q.hints?.length > 0 && (
                                <details className="group">
                                    <summary className="text-xs text-slate-500 cursor-pointer hover:text-slate-300 flex items-center gap-1">
                                        <HelpCircle size={12} /> Підказки (натисніть, щоб показати)
                                    </summary>
                                    <ul className="mt-2 space-y-1">
                                        {q.hints.map((h, i) => (
                                            <li key={i} className="text-sm text-slate-400 pl-4">💡 {h}</li>
                                        ))}
                                    </ul>
                                </details>
                            )}
                        </CardContent>
                    )}
                </Card>
            ))}
        </div>
    )
}

// ============================================================
// Main Results Page
// ============================================================
export default function ResultsPage() {
    const { sessionId } = useParams<{ sessionId: string }>()
    const navigate = useNavigate()
    const [downloading, setDownloading] = useState<string | null>(null)

    const { data, isLoading } = useQuery({
        queryKey: ['generation-result', sessionId],
        queryFn: () => generationApi.result(sessionId!).then(r => r.data),
        enabled: !!sessionId,
    })

    const session = data?.session
    const content = data?.content ?? {}
    const genType = session?.generation_type

    const genTypeLabel: Record<string, string> = {
        summary: 'Конспект', glossary: 'Глосарій',
        mcq: 'MCQ Тест', open_questions: 'Відкриті питання',
    }

    const handleExport = async (format: string) => {
        setDownloading(format)
        try {
            const exportFns: Record<string, (id: string) => Promise<{ data: Blob }>> = {
                pdf: exportApi.pdf, markdown: exportApi.markdown,
                anki: exportApi.anki, moodle: exportApi.moodle,
            }
            const res = await exportFns[format](sessionId!)
            const ext: Record<string, string> = { pdf: 'pdf', markdown: 'md', anki: 'csv', moodle: 'txt' }
            downloadBlob(res.data, `${genType}_${sessionId}.${ext[format]}`)
        } catch {/* handled */ } finally { setDownloading(null) }
    }

    if (isLoading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-[#0A0F1E]">
                <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
            </div>
        )
    }

    const tabs = genType === 'summary' ? ['summary']
        : genType === 'glossary' ? ['glossary']
            : genType === 'mcq' ? ['quiz']
                : ['questions']

    // For combined display, add sections as needed
    const availableTabs = [
        genType === 'summary' && { id: 'summary', label: 'Конспект', icon: BookOpen },
        genType === 'glossary' && { id: 'glossary', label: 'Глосарій', icon: FileText },
        genType === 'mcq' && { id: 'quiz', label: 'Тест', icon: CheckCircle2 },
        genType === 'open_questions' && { id: 'questions', label: 'Питання', icon: HelpCircle },
    ].filter(Boolean) as Array<{ id: string; label: string; icon: typeof BookOpen }>

    return (
        <div className="min-h-screen bg-[#0A0F1E] p-6 lg:p-10">
            <div className="max-w-5xl mx-auto">
                {/* Header */}
                <div className="flex items-start justify-between gap-4 mb-8">
                    <div className="flex items-start gap-4">
                        <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
                            <ArrowLeft size={18} />
                        </Button>
                        <div>
                            <div className="flex items-center gap-3 flex-wrap mb-1">
                                <h1 className="text-xl font-bold text-white">
                                    {genTypeLabel[genType ?? ''] ?? 'Результат'}
                                </h1>
                                <Badge variant="ready">
                                    <CheckCircle2 size={10} /> Готово
                                </Badge>
                            </div>
                            <p className="text-slate-400 text-sm">
                                {session?.document_title} · {data?.generation_time_ms ? `${(data.generation_time_ms / 1000).toFixed(1)}с` : ''}
                            </p>
                        </div>
                    </div>

                    {/* Export buttons */}
                    <div className="flex flex-wrap gap-2">
                        {[
                            { key: 'pdf', icon: '📄', label: 'PDF' },
                            { key: 'markdown', icon: '📝', label: 'Markdown' },
                            ...(genType === 'glossary' ? [{ key: 'anki', icon: '🃏', label: 'Anki' }] : []),
                            ...(genType === 'mcq' ? [{ key: 'moodle', icon: '🎓', label: 'Moodle' }] : []),
                        ].map(({ key, icon, label }) => (
                            <Button key={key} size="sm" variant="outline"
                                onClick={() => handleExport(key)}
                                disabled={!!downloading}
                            >
                                {downloading === key ? <Loader2 size={14} className="animate-spin" /> : (
                                    <span className="text-base">{icon}</span>
                                )}
                                <Download size={13} />
                                {label}
                            </Button>
                        ))}
                    </div>
                </div>

                {/* Tabs */}
                {tabs.length > 0 && (
                    <Tabs defaultValue={availableTabs[0]?.id ?? 'summary'}>
                        {availableTabs.length > 1 && (
                            <TabsList className="mb-6">
                                {availableTabs.map(({ id, label, icon: Icon }) => (
                                    <TabsTrigger key={id} value={id}>
                                        <Icon size={15} /> {label}
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        )}

                        <TabsContent value="summary">
                            <SummaryTab content={content as Record<string, unknown>} />
                        </TabsContent>

                        <TabsContent value="glossary">
                            <GlossaryTab content={content as Record<string, unknown>} />
                        </TabsContent>

                        <TabsContent value="quiz">
                            <MCQPlayer questions={(content?.questions ?? []) as MCQQuestion[]} />
                        </TabsContent>

                        <TabsContent value="questions">
                            <OpenQuestionsTab questions={(content?.questions ?? []) as OpenQuestion[]} />
                        </TabsContent>
                    </Tabs>
                )}
            </div>
        </div>
    )
}
