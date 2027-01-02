import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DeclareTaxProfileBodyDtoGroup,
  type DeclareTaxProfileBodyDtoLinesItem
} from '~/shared/api/generated/model/vendors'
import {
  getVendorListQueryKey,
  getVendorTaxProfileGetQueryKey,
  useVendorList,
  useVendorTaxProfileGet,
  useVendorTaxProfileSet
} from '~/shared/api/generated/operations/vendors'
import { AdminFormDialog } from '~/shared/ui/form-dialog'
import { FinanceTable } from '../../shared/components/finance-table'
import {
  FinanceButton,
  FinanceField,
  FinancePagination,
  FinanceQueryState,
  FinanceSearch,
  FinanceSelect,
  FinanceToolbar,
  financeInputClass
} from '../../shared/components/finance-ui'
import { useFinanceFeedback } from '../../shared/hooks/use-finance-feedback'
import { useFinanceSearch } from '../../shared/hooks/use-finance-search'
import { VendorTaxEstimateDialog } from './vendor-tax-estimate'

const maxTaxLines = 20
type TaxLine = DeclareTaxProfileBodyDtoLinesItem & { key: number }
type TaxVendor = { id: string; name: string }

export function VendorTaxProfiles() {
  const { t } = useTranslation('financeSettings')
  const [page, setPage] = useState(1)
  const [missingOnly, setMissingOnly] = useState(false)
  const [selected, setSelected] = useState<TaxVendor>()
  const [estimating, setEstimating] = useState<TaxVendor>()
  const { search, setSearch, debouncedSearch } = useFinanceSearch()
  const vendors = useVendorList({
    page,
    pageSize: 20,
    search: debouncedSearch || undefined,
    taxProfile: missingOnly ? 'MISSING' : undefined
  })
  return (
    <>
      <FinanceToolbar>
        <FinanceSearch
          label={t('vendorTax.search')}
          placeholder={t('vendorTax.search')}
          value={search}
          onChange={(value) => {
            setSearch(value)
            setPage(1)
          }}
        />
        <label className='flex min-h-11 items-center gap-2 text-sm'>
          <input
            type='checkbox'
            checked={missingOnly}
            onChange={(event) => {
              setMissingOnly(event.target.checked)
              setPage(1)
            }}
          />
          {t('vendorTax.missingOnly')}
        </label>
      </FinanceToolbar>
      <FinanceQueryState query={vendors}>
        <FinanceTable
          items={vendors.data?.data?.items ?? []}
          rowKey={(item) => item.id}
          onOpen={setSelected}
          columns={[
            { key: 'vendor', label: t('vendorTax.vendor'), render: (item) => item.name },
            { key: 'group', label: t('vendorTax.group'), render: (item) => item.taxGroup ?? t('vendorTax.missing') },
            {
              key: 'estimate',
              label: t('vendorTax.estimate.label'),
              render: (item) => (
                <FinanceButton
                  variant='ghost'
                  onClick={(event) => {
                    event.stopPropagation()
                    setEstimating(item)
                  }}
                >
                  {t('vendorTax.estimate.calculate')}
                </FinanceButton>
              )
            }
          ]}
        />
        <FinancePagination pagination={vendors.data?.data?.pagination} onPageChange={setPage} />
      </FinanceQueryState>
      {selected && (
        <VendorTaxProfileDialog key={selected.id} vendor={selected} onClose={() => setSelected(undefined)} />
      )}
      {estimating && <VendorTaxEstimateDialog vendor={estimating} onClose={() => setEstimating(undefined)} />}
    </>
  )
}

function VendorTaxProfileDialog({ vendor, onClose }: { vendor: TaxVendor; onClose: () => void }) {
  const { t } = useTranslation('financeSettings')
  const query = useVendorTaxProfileGet(vendor.id)
  if (!query.isSuccess || !query.data?.data) {
    return (
      <AdminFormDialog
        title={vendor.name}
        onClose={onClose}
        pending={false}
        submitDisabled
        onSubmit={(event) => event.preventDefault()}
      >
        <FinanceQueryState query={query}>{t('vendorTax.missing')}</FinanceQueryState>
      </AdminFormDialog>
    )
  }
  const profile = query.data.data.profile
  return (
    <VendorTaxForm
      vendor={vendor}
      initialGroup={profile?.group ?? 'T2'}
      initialLines={profile?.lines ?? []}
      onClose={onClose}
    />
  )
}

function VendorTaxForm({
  vendor,
  initialGroup,
  initialLines,
  onClose
}: {
  vendor: TaxVendor
  initialGroup: DeclareTaxProfileBodyDtoGroup
  initialLines: DeclareTaxProfileBodyDtoLinesItem[]
  onClose: () => void
}) {
  const { t, i18n } = useTranslation('financeSettings')
  const [group, setGroup] = useState(initialGroup)
  const [lines, setLines] = useState<TaxLine[]>(() => initialLines.map((line, key) => ({ ...line, key })))
  const [nextKey, setNextKey] = useState(initialLines.length)
  const feedback = useFinanceFeedback([getVendorListQueryKey(), getVendorTaxProfileGetQueryKey(vendor.id)], onClose)
  const save = useVendorTaxProfileSet({ mutation: feedback })
  const data = lines.map(({ taxType, ratePercent, deductible }) => ({
    taxType: taxType.trim().replace(/\s+/g, ' '),
    ratePercent: i18n.language.startsWith('vi') ? ratePercent.trim().replace(',', '.') : ratePercent.trim(),
    deductible
  }))
  const valid =
    data.length <= maxTaxLines &&
    data.every(
      ({ taxType, ratePercent }) =>
        taxType.length > 0 && taxType.length <= 100 && ratePercent.length <= 20 && /^\d+(\.\d+)?$/.test(ratePercent)
    )
  function update(key: number, change: Partial<DeclareTaxProfileBodyDtoLinesItem>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...change } : line)))
  }
  return (
    <AdminFormDialog
      title={t('vendorTax.edit', { name: vendor.name })}
      onClose={onClose}
      pending={save.isPending}
      submitLabel={t('vendorTax.save')}
      submitDisabled={!valid}
      onSubmit={(event) => {
        event.preventDefault()
        if (valid && !save.isPending) save.mutate({ id: vendor.id, data: { group, lines: data } })
      }}
    >
      <fieldset className='grid gap-4' disabled={save.isPending}>
        <FinanceField label={t('vendorTax.group')}>
          <FinanceSelect
            value={group}
            onChange={(event) => {
              const selected = Object.values(DeclareTaxProfileBodyDtoGroup).find(
                (value) => value === event.target.value
              )
              if (selected) setGroup(selected)
            }}
          >
            {Object.values(DeclareTaxProfileBodyDtoGroup).map((value) => (
              <option key={value}>{value}</option>
            ))}
          </FinanceSelect>
        </FinanceField>
        {lines.map((line) => (
          <div key={line.key} className='grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2'>
            <FinanceField label={t('vendorTax.type')} required>
              <input
                className={financeInputClass}
                required
                value={line.taxType}
                onChange={(e) => update(line.key, { taxType: e.target.value })}
              />
            </FinanceField>
            <FinanceField label={t('vendorTax.rate')} required>
              <input
                className={financeInputClass}
                required
                inputMode='decimal'
                maxLength={20}
                value={line.ratePercent}
                onChange={(e) => update(line.key, { ratePercent: e.target.value })}
              />
            </FinanceField>
            <label className='flex min-h-11 items-center gap-2 text-sm'>
              <input
                type='checkbox'
                checked={line.deductible}
                onChange={(e) => update(line.key, { deductible: e.target.checked })}
              />
              {t('vendorTax.deductible')}
            </label>
            <FinanceButton
              variant='ghost'
              onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}
            >
              {t('vendorTax.remove')}
            </FinanceButton>
          </div>
        ))}
        <FinanceButton
          className='justify-self-start'
          disabled={lines.length >= maxTaxLines}
          onClick={() => {
            setLines((current) => [...current, { key: nextKey, taxType: '', ratePercent: '', deductible: false }])
            setNextKey(nextKey + 1)
          }}
        >
          {t('vendorTax.add')}
        </FinanceButton>
      </fieldset>
    </AdminFormDialog>
  )
}
