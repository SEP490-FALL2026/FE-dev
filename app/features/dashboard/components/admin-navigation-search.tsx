import { useTranslation } from 'react-i18next'
import { SearchableSelect, type SearchableOption } from '~/shared/ui/searchable-select'
import { itAdminMenuItems, isValidItAdminTab, type ItAdminTabKey } from '../it-admin'
import { superAdminNavItems, isValidSuperAdminTab, type SuperAdminTabKey } from '../super-admin'

type Navigation =
  | { role: 'it-admin'; onSelect: (tab: ItAdminTabKey) => void }
  | { role: 'super-admin'; onSelect: (tab: SuperAdminTabKey) => void }

export function AdminNavigationSearch(props: Navigation) {
  const { t: translate } = useTranslation('common')
  const { t: translateMenu } = useTranslation(props.role === 'it-admin' ? 'itAdmin' : 'admin')
  const label = translate('navigation.searchMenu')
  const options =
    props.role === 'super-admin'
      ? superAdminNavItems.map((item) => ({
          value: item.key,
          label: translateMenu(`navigation.${item.translationKey}`)
        }))
      : itAdminMenuItems.flatMap<SearchableOption>((item) => {
          const group = translateMenu(`navigation.${item.translationKey}`)
          if (item.directTabKey) return [{ value: item.directTabKey, label: group }]
          return (item.children ?? []).map((child) => {
            const name = translateMenu(`navigation.${child.translationKey}`)
            return { value: child.key, label: name, description: name === group ? undefined : group }
          })
        })

  return (
    <SearchableSelect
      aria-label={label}
      placeholder={label}
      options={options}
      value=''
      onChange={(value) => {
        if (props.role === 'it-admin' && isValidItAdminTab(value)) props.onSelect(value)
        if (props.role === 'super-admin' && isValidSuperAdminTab(value)) props.onSelect(value)
      }}
    />
  )
}
