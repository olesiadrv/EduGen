import { useQuery } from '@tanstack/react-query'
import { documentsApi, generationApi } from '../api/client'

/**
 * Poll document processing status every 2 seconds until ready/error.
 */
export function useDocumentStatus(documentId: string | null) {
    return useQuery({
        queryKey: ['document-status', documentId],
        queryFn: () => documentsApi.status(documentId!).then(r => r.data),
        enabled: !!documentId,
        refetchInterval: (query) => {
            const data = query.state.data
            if (data?.status === 'ready' || data?.status === 'error') return false
            return 2000
        },
        staleTime: 0,
    })
}

/**
 * Poll generation status every 2 seconds until ready/error.
 */
export function useGenerationStatus(sessionId: string | null) {
    return useQuery({
        queryKey: ['generation-status', sessionId],
        queryFn: () => generationApi.status(sessionId!).then(r => r.data),
        enabled: !!sessionId,
        refetchInterval: (query) => {
            const data = query.state.data
            if (data?.status === 'ready' || data?.status === 'error') return false
            return 2000
        },
        staleTime: 0,
    })
}
