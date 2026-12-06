import { describe, expect, it } from 'vitest'
import { createInstance } from 'i18next'

import { resources } from './resources'
import { namespaceLoaders } from './namespace-loaders'

describe('translation resources', () => {
  it('uses singular and plural English labels while preserving Vietnamese count labels', async () => {
    const translator = createInstance()
    await translator.init({ resources, lng: 'en', fallbackLng: 'vi', interpolation: { escapeValue: false } })
    const translate = translator.t as unknown as (key: string, options: { count: number }) => string
    for (const [key, singular, plural] of [
      ['employee:requestList.total', '1 request', '2 requests'],
      ['employee:requestList.groupMembers', '1 beneficiary', '2 beneficiaries'],
      ['manager:selectedPeople', '1 employee selected', '2 employees selected'],
      ['manager:requestDetail.lineCountValue', '1 seat', '2 seats'],
      ['requestFlow:monthsValue', '1 month', '2 months'],
      ['requestFlow:ticket.selected', '1 item selected', '2 items selected']
    ] as const) {
      expect(translate(key, { count: 1 })).toBe(singular)
      expect(translate(key, { count: 2 })).toBe(plural)
    }
    await translator.changeLanguage('vi')
    expect(translate('employee:requestList.total', { count: 1 })).toBe('1 yêu cầu')
    expect(translate('employee:requestList.total', { count: 2 })).toBe('2 yêu cầu')
    expect(translate('requestFlow:monthsValue', { count: 1 })).toBe('1 tháng')
  })

  it('organizes both locales into matching shared, auth and business namespaces', () => {
    const expectedNamespaces = [
      'admin',
      'adminAccounts',
      'adminOrganization',
      'adminPersonnel',
      'approvals',
      'approvalsBudget',
      'approvalsNeed',
      'approvalsSpend',
      'auth',
      'common',
      'dashboard',
      'devicePrivacy',
      'employee',
      'errors',
      'finance',
      'financeBudget',
      'financeSettings',
      'itAdmin',
      'itCatalog',
      'itDepartmentWork',
      'itDevices',
      'itIssues',
      'itNewSoftware',
      'itOffboarding',
      'itProvisioning',
      'itPurchases',
      'itRenewals',
      'itTransfers',
      'landing',
      'manager',
      'notFound',
      'requestFlow',
      'theme'
    ]

    expect(Object.keys(resources.vi).sort()).toEqual(Object.keys(namespaceLoaders.vi).sort())
    expect(Object.keys(resources.en).sort()).toEqual(Object.keys(namespaceLoaders.en).sort())
    expect(Object.keys(resources.vi)).toEqual(expect.arrayContaining(expectedNamespaces))
    expect(Object.keys(resources.en)).toEqual(expect.arrayContaining(expectedNamespaces))
    expect(resources.vi).toHaveProperty('landing.lifecycle.purchased')
    expect(resources.en).toHaveProperty('landing.lifecycle.purchased')
    expect(resources.vi).toHaveProperty('auth.roles.spending-approver.label')
    expect(resources.en).toHaveProperty('auth.roles.spending-approver.label')
    expect(resources.vi).toHaveProperty('dashboard.navigation.overview')
    expect(resources.en).toHaveProperty('dashboard.navigation.overview')
  })

  it('keeps every integrated business translation key in both languages', () => {
    function keys(value: Record<string, unknown>, prefix = ''): string[] {
      return Object.entries(value).flatMap(([key, child]) =>
        child && typeof child === 'object'
          ? keys(child as Record<string, unknown>, `${prefix}${key}.`)
          : [`${prefix}${key}`]
      )
    }
    for (const namespace of [
      'devicePrivacy',
      'admin',
      'adminAccounts',
      'adminOrganization',
      'adminPersonnel',
      'approvals',
      'approvalsBudget',
      'approvalsNeed',
      'approvalsSpend',
      'finance',
      'financeBudget',
      'financeSettings',
      'itAdmin',
      'itCatalog',
      'itDepartmentWork',
      'itDevices',
      'itIssues',
      'itNewSoftware',
      'itOffboarding',
      'itProvisioning',
      'itPurchases',
      'itRenewals',
      'itTransfers',
      'employee',
      'manager',
      'requestFlow'
    ] as const) {
      // English needs one/other while Vietnamese can use one unsuffixed message for every count.
      const semanticKeys = (value: Record<string, unknown>) =>
        [...new Set(keys(value).map((key) => key.replace(/_(zero|one|two|few|many|other)$/, '')))].sort()
      expect(semanticKeys(resources.en[namespace]), namespace).toEqual(semanticKeys(resources.vi[namespace]))
    }
  })
})
