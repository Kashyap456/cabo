import { useMutation, useQuery } from '@tanstack/react-query'
import axios from 'axios'

import { useAuthStore } from '@/stores/auth'

export interface SessionInfo {
  user_id: string
  nickname: string
  expires_at: string
  created_at: string
}

const applySession = (session: SessionInfo) => {
  useAuthStore.getState().setSessionInfo(session.nickname, session.user_id)
  return session
}

export const getOrCreateSession = async (): Promise<SessionInfo> => {
  try {
    const response = await axios.get<SessionInfo>('/sessions/validate')
    return applySession(response.data)
  } catch (error) {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      throw error
    }
  }

  const response = await axios.post<SessionInfo>('/sessions/', {
    nickname: null,
  })
  return applySession(response.data)
}

export const useSessionBootstrap = () =>
  useQuery({
    queryKey: ['session'],
    queryFn: getOrCreateSession,
    staleTime: Infinity,
    retry: 1,
  })

export const useCreateSession = () => {
  const { setSessionInfo } = useAuthStore()
  return useMutation({
    mutationFn: async (nickname: string | null) => {
      const response = await axios.post(`/sessions/`, { nickname })
      return response.data
    },
    onSuccess: (data) => {
      setSessionInfo(data.nickname, data.user_id)
    },
  })
}

export const useUpdateNickname = () => {
  const { setSessionInfo, sessionId } = useAuthStore()
  return useMutation({
    mutationFn: async (nickname: string) => {
      const response = await axios.put(`/sessions/nickname`, { nickname })
      return response.data
    },
    onSuccess: (data) => {
      setSessionInfo(data.nickname, sessionId!)
    },
  })
}

export default useCreateSession
