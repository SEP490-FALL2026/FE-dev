import axios from 'axios'
import type { QueryClient } from '@tanstack/react-query'

import type { MeGet200, MeResponseDtoData, SessionTokenResponseDtoData } from '~/shared/api/generated/model'
import { authLogin } from '~/shared/api/generated/operations/auth/auth-login'
import { authLogout } from '~/shared/api/generated/operations/auth/auth-logout'
import { authRefresh } from '~/shared/api/generated/operations/auth/auth-refresh'
import { getMeGetQueryOptions } from '~/shared/api/generated/operations/me/me-get'
import { configureApiAuth } from '~/shared/api/axios-client'
import { USER_ROLES, type UserRole } from '~/entities/user-role/user-role'
import { claimTabOwnership, clearTabOwnership } from './auth-tab-session'

const REFRESH_KEY = 'saas-sentry.refresh-token'
const LEGACY_TOKENS_KEY = 'saas-sentry.auth-tokens'
type SessionTokens = NonNullable<SessionTokenResponseDtoData>
const ROLE_MAP: Record<string, UserRole> = {
  SUPER_ADMIN: 'super-admin',
  IT_ADMIN: 'it-admin',
  MANAGER: 'manager',
  SPENDING_APPROVER: 'spending-approver',
  FINANCE: 'finance',
  EMPLOYEE: 'employee'
}

export interface AuthSession {
  user: NonNullable<MeResponseDtoData>
  roles: UserRole[]
  role: UserRole | null
}

export type AuthState = { status: 'checking' | 'guest' | 'authenticated' | 'unavailable'; session: AuthSession | null }

let state: AuthState = { status: 'checking', session: null }
let accessToken: string | null = null
let refreshTokenInMemory: string | null = null
let expiresAt = 0
let refreshFlight: { generation: number; promise: Promise<string | null> } | null = null
let initializePromise: Promise<void> | null = null
let initializeNoticeTimer: ReturnType<typeof setTimeout> | null = null
let logoutPromise: Promise<void> | null = null
let queryClient: QueryClient | null = null
let unsubscribeProfileUpdates: (() => void) | undefined
let generation = 0
const listeners = new Set<() => void>()

function publish(next: AuthState) {
  state = next
  listeners.forEach((listener) => listener())
}

function removeLegacyTokens() {
  try {
    if (typeof window !== 'undefined') localStorage.removeItem(LEGACY_TOKENS_KEY)
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

function readRefreshToken(): string | null {
  if (refreshTokenInMemory) return refreshTokenInMemory
  try {
    return typeof window === 'undefined' ? null : sessionStorage.getItem(REFRESH_KEY)
  } catch {
    return null
  }
}

function saveRefreshToken(token: string | null) {
  try {
    if (typeof window === 'undefined') return
    if (token) sessionStorage.setItem(REFRESH_KEY, token)
    else sessionStorage.removeItem(REFRESH_KEY)
  } catch {
    /* Private browsing may disable storage. */
  }
}

function saveTokens(tokens: SessionTokens) {
  accessToken = tokens.accessToken
  refreshTokenInMemory = tokens.refreshToken
  expiresAt = Date.parse(tokens.expiresAt)
  saveRefreshToken(tokens.refreshToken)
}

export function configureAuthQueryClient(client: QueryClient | null) {
  unsubscribeProfileUpdates?.()
  queryClient = client
  const profileKey = getMeGetQueryOptions().queryKey[0]
  unsubscribeProfileUpdates = client?.getQueryCache().subscribe((event) => {
    if (
      state.status !== 'authenticated' ||
      event.type !== 'updated' ||
      event.action.type !== 'success' ||
      event.query.queryKey[0] !== profileKey
    )
      return
    const response = client.getQueryData<MeGet200>(event.query.queryKey)
    if (!response?.data) return
    publish({ status: 'authenticated', session: sessionFromProfile(response.data) })
  })
}

function sessionFromProfile(user: NonNullable<MeResponseDtoData>): AuthSession {
  const roles =
    user.roles.length === 1
      ? user.roles.map((value) => ROLE_MAP[value]).filter((role): role is UserRole => Boolean(role))
      : []
  const role = user.roles.length === 1 ? (USER_ROLES.find((candidate) => roles.includes(candidate)) ?? null) : null
  return { user, roles, role }
}
export function subscribeAuthSession(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export function getAuthState() {
  return state
}
export function getAuthSession() {
  return state.session
}
export function getCurrentUserRole() {
  return state.session?.role ?? null
}
export function isAuthenticated() {
  return state.status === 'authenticated'
}

export function clearAuthSession() {
  generation += 1
  accessToken = null
  refreshTokenInMemory = null
  expiresAt = 0
  removeLegacyTokens()
  saveRefreshToken(null)
  clearTabOwnership()
  queryClient?.clear()
  publish({ status: 'guest', session: null })
}

export function refreshAccessToken(): Promise<string | null> {
  if (refreshFlight?.generation === generation) return refreshFlight.promise
  const refreshToken = readRefreshToken()
  if (!refreshToken) return Promise.resolve(null)
  const startedAt = generation
  const promise = claimTabOwnership()
    .then((owned) =>
      owned && startedAt === generation
        ? authRefresh({ refreshToken }, { skipAuth: true, skipAuthRefresh: true })
        : null
    )
    .then((response) => {
      if (!response || startedAt !== generation) return null
      if (!response.data) throw new Error('AUTH.EMPTY_RESPONSE')
      saveTokens(response.data)
      return response.data.accessToken
    })
    .catch((error: unknown) => {
      if (
        startedAt === generation &&
        axios.isAxiosError(error) &&
        error.response?.data?.error?.code === 'AUTH.SESSION_INVALID'
      )
        clearAuthSession()
      throw error
    })
    .finally(() => {
      if (refreshFlight?.promise === promise) refreshFlight = null
    })
  refreshFlight = { generation: startedAt, promise }
  return promise
}

async function loadMe(expectedGeneration: number): Promise<AuthSession> {
  if (!queryClient) throw new Error('AUTH.QUERY_CLIENT_MISSING')
  const response = await queryClient.fetchQuery({
    ...getMeGetQueryOptions(),
    staleTime: 0,
    retry: false,
    // Let the bounded HTTP request report offline errors instead of pausing bootstrap indefinitely.
    networkMode: 'always'
  })
  if (expectedGeneration !== generation) throw new Error('AUTH.CANCELLED')
  if (!response.data) throw new Error('AUTH.EMPTY_ME')
  const session = sessionFromProfile(response.data)
  publish({ status: 'authenticated', session })
  return session
}

export async function login(email: string, password: string): Promise<AuthSession> {
  const startedAt = ++generation
  const response = await authLogin({ email: email.trim(), password }, { skipAuth: true, skipAuthRefresh: true })
  if (!response.data) throw new Error('AUTH.EMPTY_RESPONSE')
  if (startedAt !== generation) throw new Error('AUTH.CANCELLED')
  removeLegacyTokens()
  clearTabOwnership()
  await claimTabOwnership()
  if (startedAt !== generation) throw new Error('AUTH.CANCELLED')
  saveTokens(response.data)
  try {
    return await loadMe(startedAt)
  } catch (error) {
    if (startedAt !== generation) throw error
    if (!axios.isAxiosError(error) || error.response?.status === 401) clearAuthSession()
    else publish({ status: 'unavailable', session: null })
    throw error
  }
}

export function initializeAuthSession(): Promise<void> {
  const showChecking = () => {
    if (initializeNoticeTimer) clearTimeout(initializeNoticeTimer)
    const startedAt = generation
    publish({ status: 'checking', session: null })
    initializeNoticeTimer = setTimeout(() => {
      initializeNoticeTimer = null
      if (startedAt === generation && state.status === 'checking') publish({ status: 'unavailable', session: null })
    }, 8000)
  }
  if (initializePromise) {
    if (state.status === 'unavailable') showChecking()
    return initializePromise
  }
  if (state.status === 'authenticated') return Promise.resolve()
  removeLegacyTokens()
  if (!readRefreshToken()) {
    publish({ status: 'guest', session: null })
    return Promise.resolve()
  }
  showChecking()
  initializePromise = (async () => {
    const startedAt = generation
    try {
      if (!accessToken || Date.now() >= expiresAt - 30_000) await refreshAccessToken()
      if (accessToken) await loadMe(startedAt)
      else clearAuthSession()
    } catch (error) {
      if (startedAt !== generation) return
      if (axios.isAxiosError(error) && error.response?.status === 401) clearAuthSession()
      else if (readRefreshToken()) publish({ status: 'unavailable', session: null })
      else clearAuthSession()
    }
  })().finally(() => {
    if (initializeNoticeTimer) clearTimeout(initializeNoticeTimer)
    initializeNoticeTimer = null
    initializePromise = null
  })
  return initializePromise
}

export function logout(): Promise<void> {
  if (logoutPromise) return logoutPromise
  logoutPromise = (async () => {
    if (refreshFlight?.generation === generation) {
      try {
        await refreshFlight.promise
      } catch {
        // Logout still attempts to revoke the token left in this tab.
      }
    }
    const refreshToken = readRefreshToken()
    try {
      if (refreshToken && (await claimTabOwnership()))
        await authLogout({ refreshToken }, { skipAuth: true, skipAuthRefresh: true })
    } finally {
      clearAuthSession()
    }
  })().finally(() => {
    logoutPromise = null
  })
  return logoutPromise
}

configureApiAuth({
  getAccessToken: () => accessToken,
  refreshAccessToken,
  onSessionExpired: clearAuthSession
})
