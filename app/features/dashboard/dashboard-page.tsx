import { motion, useReducedMotion } from 'motion/react'
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

import type { UserRole } from '~/entities/user-role/user-role'
import { useDocumentTitle } from '~/shared/lib/use-document-title'
import { useMeGet } from '~/shared/api/generated/operations/me/me-get'
import { LoadingIndicator } from '~/shared/ui/page-loading'
import { getAuthState, subscribeAuthSession } from '../auth/auth-session'
import { PolicyAcknowledgementGate } from '~/entities/policy/components/policy-acknowledgement-gate'
import { canCreatePersonalRequest } from '~/entities/request/personal-request-permission'
import { formatCurrencyParts } from '~/shared/lib/money'

import { DashboardHeader } from './components/dashboard-header'
import { DashboardLed } from './components/dashboard-led'
import { SharedProfileView } from './components/shared-profile-view'
import { DashboardSidebar } from './components/dashboard-sidebar'
import { FinanceWorkAlerts, SpendingWorkAlerts } from './components/dashboard-work-alerts'
import './components/dashboard-shell.css'
import './components/admin-shell.css'
import { AdminNavigationSearch } from './components/admin-navigation-search'

// Role views
import { getParentMenuKey, isValidItAdminTab, type ItAdminTabKey, ItAdminScreen } from './it-admin'

import { EmployeeScreen, getParentEmployeeMenuKey, isValidEmployeeTab, type EmployeeTabKey } from './employee'

import { getParentApprovalMenuKey, isValidApprovalTab, type ApprovalTabKey, ApprovalScreen } from './approvals'

import { isValidFinanceTab, type FinanceTabKey, FinanceScreen } from './finance'

import {
  getParentManagerMenuKey,
  isValidManagerTab,
  type ManagerTabKey,
  ManagerScreen,
  ManagerProfileDetails
} from './manager'
import './manager/manager-workspace.css'

import { isValidSuperAdminTab, SUPER_ADMIN_PATH, type SuperAdminTabKey, SuperAdminScreen } from './super-admin'

const DefaultDashboardView = lazy(() =>
  import('./components/default-dashboard-view').then((module) => ({ default: module.DefaultDashboardView }))
)

export function DashboardPage({ role }: { role: UserRole }) {
  const { i18n, t } = useTranslation('dashboard')
  const { t: tErrors } = useTranslation('errors')
  const shouldReduceMotion = useReducedMotion()
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const auth = useSyncExternalStore(subscribeAuthSession, getAuthState, getAuthState)
  const fullName = auth.session?.user.employee.fullName ?? ''
  const profile = {
    displayName: fullName,
    initials: fullName
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .slice(-2)
      .join('')
  }
  const locale = i18n.resolvedLanguage === 'en' ? 'en-US' : 'vi-VN'

  const isItAdmin = role === 'it-admin'
  const isEmployee = role === 'employee'
  const isFinance = role === 'finance'
  const isManager = role === 'manager'
  const isApprover = role === 'spending-approver'
  const isSuperAdmin = role === 'super-admin'
  const me = useMeGet({ query: { enabled: true, refetchInterval: 12 * 60 * 1000 } })
  const managerSelfService =
    isManager && !me.isError && !!me.data?.data && me.data.data.roles.includes('MANAGER') && !me.data.data.managerScope

  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const personnelFormPage = isSuperAdmin && location.pathname.startsWith(`${SUPER_ADMIN_PATH}/personnel/`)
  const tabParam = personnelFormPage ? null : searchParams.get('tab')
  const personalWorkspace = !isEmployee && !personnelFormPage && searchParams.get('workspace') === 'personal'

  // IT Admin Tabs
  const activeTab: ItAdminTabKey = isItAdmin && isValidItAdminTab(tabParam) ? tabParam : 'overview'
  const activeParent = isItAdmin ? getParentMenuKey(activeTab) : 'overview'

  const personalTab =
    tabParam === 'personal-request' ? 'create-request' : tabParam === 'request-approval' ? 'request-detail' : tabParam
  const managerBudget =
    isManager && (tabParam === 'annual-budget' || location.pathname.startsWith('/dashboard/manager/annual-budget/'))
  const managerPersonal =
    isManager &&
    !managerBudget &&
    ((managerSelfService && (personalTab === null || isValidEmployeeTab(personalTab))) ||
      (personalTab === 'issue-detail' && !searchParams.has('ticketId')))

  // Employee Tabs
  const activeEmployeeTab: EmployeeTabKey =
    (isEmployee || managerPersonal || personalWorkspace) && isValidEmployeeTab(personalTab) ? personalTab : 'overview'
  const activeEmployeeParent =
    isEmployee || managerSelfService || personalWorkspace ? getParentEmployeeMenuKey(activeEmployeeTab) : 'overview'

  // Manager Tabs
  const managerFormPage = isManager && location.pathname.startsWith('/dashboard/manager/annual-budget/')
  const activeManagerTab: ManagerTabKey = managerFormPage
    ? 'annual-budget'
    : isManager && isValidManagerTab(tabParam)
      ? tabParam
      : 'overview'
  const activeManagerParent = isManager
    ? getParentManagerMenuKey(activeManagerTab, searchParams.get('from'))
    : 'overview'

  // Approval Tabs
  const activeApprovalTab: ApprovalTabKey = isApprover && isValidApprovalTab(tabParam) ? tabParam : 'overview'
  const activeApprovalParent = isApprover ? getParentApprovalMenuKey(activeApprovalTab) : 'overview'

  // Finance Tabs
  const activeFinanceTab: FinanceTabKey = isFinance && isValidFinanceTab(tabParam) ? tabParam : 'overview'

  // Super Admin Tabs
  const activeSuperAdminTab: SuperAdminTabKey = personnelFormPage
    ? 'personnel'
    : isSuperAdmin && isValidSuperAdminTab(tabParam)
      ? tabParam
      : 'overview'

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    licenses: true,
    optimize: true,
    'software-catalog': true,
    'self-service': isItAdmin && activeParent === 'self-service',
    people: true,
    'usage-sources': true
  })

  const adminShell = (isItAdmin || isSuperAdmin) && !personalWorkspace
  useEffect(() => {
    if (!adminShell || !mobileNavigationOpen) return
    const desktop = window.matchMedia('(min-width: 1024px)')
    const closeDrawer = () => {
      if (desktop.matches) setMobileNavigationOpen(false)
    }
    desktop.addEventListener('change', closeDrawer)
    return () => desktop.removeEventListener('change', closeDrawer)
  }, [adminShell, mobileNavigationOpen])

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const updateTab = (tab: string, extraParams?: Record<string, string>) => {
    const nextParams = new URLSearchParams()
    if (tab !== 'overview') {
      nextParams.set('tab', tab)
    }
    if (extraParams) {
      Object.entries(extraParams).forEach(([k, v]) => nextParams.set(k, v))
    }
    if (personnelFormPage) void navigate({ pathname: SUPER_ADMIN_PATH, search: nextParams.toString() })
    else if (isManager && location.pathname !== '/dashboard/manager')
      void navigate({ pathname: '/dashboard/manager', search: nextParams.toString() })
    else setSearchParams(nextParams)
    setMobileNavigationOpen(false)
  }

  const handleSelectTab = (tab: ItAdminTabKey, extraParams?: Record<string, string>) => {
    const parent = getParentMenuKey(tab)
    if (parent !== 'overview' && !openSections[parent]) setOpenSections((previous) => ({ ...previous, [parent]: true }))
    updateTab(tab, extraParams)
  }
  const handleSelectEmployeeTab = (tab: EmployeeTabKey, extraParams?: Record<string, string>) => {
    if (personalWorkspace) return updateTab(tab, { ...extraParams, workspace: 'personal' })
    if (isManager && !managerSelfService && tab === 'issues') return updateTab('overview', { notifications: 'open' })
    updateTab(tab, extraParams)
  }
  const handleSelectManagerTab = (tab: ManagerTabKey, extraParams?: Record<string, string>) => {
    const departmentId = searchParams.get('departmentId')
    const next = new URLSearchParams({
      ...(departmentId ? { departmentId } : {}),
      ...(tab === 'overview' ? {} : { tab }),
      ...extraParams
    })
    if (managerFormPage) void navigate({ pathname: '/dashboard/manager', search: next.toString() })
    else setSearchParams(next)
    setMobileNavigationOpen(false)
  }
  const handleSelectApprovalTab = (tab: ApprovalTabKey, extraParams?: Record<string, string>) =>
    updateTab(tab, extraParams)
  const handleSelectFinanceTab = (tab: FinanceTabKey, extraParams?: Record<string, string>) =>
    updateTab(tab, extraParams)
  const handleSelectSuperAdminTab = (tab: SuperAdminTabKey, extraParams?: Record<string, string>) =>
    updateTab(tab, extraParams)

  const navigationSearch = personalWorkspace ? null : isItAdmin ? (
    <AdminNavigationSearch role='it-admin' onSelect={handleSelectTab} />
  ) : isSuperAdmin ? (
    <AdminNavigationSearch role='super-admin' onSelect={handleSelectSuperAdminTab} />
  ) : null

  const formatCurrency = (value: number) =>
    formatCurrencyParts(
      new Intl.NumberFormat(locale, { currency: 'VND', maximumFractionDigits: 0, style: 'currency' }).formatToParts(
        value
      ),
      'VND'
    )
  const formatCompact = (value: number) =>
    formatCurrencyParts(
      new Intl.NumberFormat(locale, {
        currency: 'VND',
        maximumFractionDigits: 0,
        style: 'currency'
      }).formatToParts(value),
      'VND'
    )
  const formatNumber = (value: number) => new Intl.NumberFormat(locale).format(value)
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(
      new Date(`${value}T00:00:00`)
    )
  const formatMonth = (value: string) =>
    new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(`${value}T00:00:00`))

  useDocumentTitle(t('documentTitle'))

  return (
    <div className='dashboard-shell fixed inset-0 flex overflow-hidden' data-admin-shell={adminShell || undefined}>
      <DashboardSidebar
        navigationSearch={navigationSearch}
        employeeCanRequest={!me.isError && canCreatePersonalRequest(me.data?.data)}
        employeeSelfServiceOnly={false}
        managerSelfService={managerSelfService}
        managerUpcomingBudget={managerSelfService && !!me.data?.data?.upcomingUnits.length}
        personalWorkspace={personalWorkspace}
        activeApprovalParent={activeApprovalParent}
        activeApprovalTab={activeApprovalTab}
        activeEmployeeParent={activeEmployeeParent}
        activeEmployeeTab={activeEmployeeTab}
        activeFinanceTab={activeFinanceTab}
        activeManagerParent={activeManagerParent}
        activeManagerTab={activeManagerTab}
        activeParent={activeParent}
        activeSuperAdminTab={activeSuperAdminTab}
        activeTab={activeTab}
        mobileNavigationOpen={mobileNavigationOpen}
        onCloseMobileNavigation={() => setMobileNavigationOpen(false)}
        onSelectApprovalTab={handleSelectApprovalTab}
        onSelectEmployeeTab={handleSelectEmployeeTab}
        onSelectFinanceTab={handleSelectFinanceTab}
        onSelectItAdminTab={handleSelectTab}
        onSelectManagerTab={handleSelectManagerTab}
        onSelectSuperAdminTab={handleSelectSuperAdminTab}
        openSections={openSections}
        role={role}
        toggleSection={toggleSection}
      />

      <div
        inert={adminShell && mobileNavigationOpen}
        className={`flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${adminShell ? 'lg:pl-72' : 'lg:pl-[19.5rem]'}`}
      >
        <DashboardHeader
          navigationSearch={navigationSearch}
          profileActive={tabParam === 'profile'}
          employeeAvatarUrl={me.data?.data?.avatar?.url ?? null}
          mobileNavigationOpen={mobileNavigationOpen}
          onOpenProfile={() => handleSelectEmployeeTab('profile')}
          personalWorkspace={personalWorkspace}
          onTogglePersonalWorkspace={
            isEmployee || managerSelfService
              ? undefined
              : () => updateTab('overview', personalWorkspace ? undefined : { workspace: 'personal' })
          }
          onToggleMobileNavigation={() => setMobileNavigationOpen((open) => !open)}
          profile={profile}
          role={role}
        />

        <motion.main
          ref={main}
          animate={{ opacity: 1, y: 0 }}
          className={`dashboard-main mx-auto min-h-0 w-full max-w-[100rem] flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:px-8 lg:pt-4 ${isFinance || isApprover ? 'pb-24 sm:pb-24' : 'lg:pb-8'} ${isManager ? 'manager-workspace' : ''}`}
          initial={shouldReduceMotion || adminShell ? false : { opacity: 0, y: 8 }}
          key={
            adminShell && isSuperAdmin
              ? activeSuperAdminTab
              : personalWorkspace
                ? `personal-${activeEmployeeTab}`
                : isItAdmin
                  ? activeTab
                  : isEmployee
                    ? activeEmployeeTab
                    : isFinance
                      ? activeFinanceTab
                      : isApprover
                        ? `${activeApprovalTab}-${searchParams.get('id') ?? ''}`
                        : 'general'
          }
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          {!adminShell && <DashboardLed />}
          <PolicyAcknowledgementGate>
            {tabParam === 'profile' ? (
              <SharedProfileView additionalDetails={isManager ? <ManagerProfileDetails /> : undefined} />
            ) : personalWorkspace ? (
              <EmployeeScreen tab={activeEmployeeTab} onSelectTab={handleSelectEmployeeTab} />
            ) : isItAdmin ? (
              <ItAdminScreen
                tab={activeTab}
                itemId={searchParams.get('id') ?? undefined}
                onSelectTab={handleSelectTab}
              />
            ) : isEmployee || managerPersonal ? (
              <EmployeeScreen tab={activeEmployeeTab} onSelectTab={handleSelectEmployeeTab} />
            ) : isManager ? (
              <ManagerScreen tab={activeManagerTab} onSelectTab={handleSelectManagerTab} />
            ) : isApprover ? (
              <ApprovalScreen
                displayName={profile.displayName}
                formatCurrency={formatCurrency}
                itemId={searchParams.get('id') || undefined}
                onSelectTab={handleSelectApprovalTab}
                tab={activeApprovalTab}
              />
            ) : isFinance ? (
              <FinanceScreen
                formatCurrency={formatCurrency}
                itemId={searchParams.get('id') || undefined}
                onSelectTab={handleSelectFinanceTab}
                tab={activeFinanceTab}
              />
            ) : isSuperAdmin ? (
              <SuperAdminScreen tab={activeSuperAdminTab} onSelectTab={handleSelectSuperAdminTab} />
            ) : (
              <Suspense fallback={<LoadingIndicator message={tErrors('loading')} />}>
                <DefaultDashboardView
                  displayName={profile.displayName}
                  formatCompact={formatCompact}
                  formatCurrency={formatCurrency}
                  formatDate={formatDate}
                  formatMonth={formatMonth}
                  formatNumber={formatNumber}
                />
              </Suspense>
            )}
          </PolicyAcknowledgementGate>
        </motion.main>
        {!mobileNavigationOpen && !personalWorkspace && isFinance && (
          <FinanceWorkAlerts
            onSelectTab={(tab, params) => {
              main.current?.scrollTo({ top: 0 })
              handleSelectFinanceTab(tab, params)
            }}
          />
        )}
        {!mobileNavigationOpen && !personalWorkspace && isApprover && (
          <SpendingWorkAlerts
            onSelectTab={(tab, params) => {
              main.current?.scrollTo({ top: 0 })
              handleSelectApprovalTab(tab, params)
            }}
          />
        )}
      </div>
    </div>
  )
}
