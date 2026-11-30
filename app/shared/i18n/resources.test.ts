import { describe, expect, it } from 'vitest'

import { resources } from './resources'
import { namespaceLoaders } from './namespace-loaders'

describe('translation resources', () => {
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
