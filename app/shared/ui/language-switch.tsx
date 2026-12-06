import { QueryClientContext } from '@tanstack/react-query'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'

import { setAppLanguage, type SupportedLanguage } from '~/shared/i18n/i18n'

const languages: SupportedLanguage[] = ['vi', 'en']

export function LanguageSwitch() {
  const { i18n, t } = useTranslation('common')
  const queryClient = useContext(QueryClientContext)
  const currentLanguage = i18n.resolvedLanguage?.split('-')[0] ?? 'vi'

  const handleSelectLanguage = (language: SupportedLanguage) => {
    void setAppLanguage(language).then(() => {
      if (language !== currentLanguage) {
        void queryClient?.invalidateQueries()
      }
    })
  }

  return (
    <div
      aria-label={t('language.selector')}
      className='flex h-[3.125rem] w-24 shrink-0 items-center rounded-full border border-border bg-surface/80 p-0.5 backdrop-blur md:h-10 md:w-[4.75rem] md:p-1'
      role='group'
    >
      {languages.map((language) => {
        const isCurrent = currentLanguage === language
        const languageName = t(language === 'vi' ? 'language.vietnamese' : 'language.english')

        return (
          <button
            aria-label={t('language.switchTo', { language: languageName })}
            aria-pressed={isCurrent}
            className='min-h-11 min-w-11 w-1/2 rounded-full py-1.5 text-center text-xs font-semibold text-muted-foreground transition-colors hover:text-primary aria-pressed:bg-primary-soft aria-pressed:text-primary md:min-h-0 md:min-w-0'
            key={language}
            onClick={() => handleSelectLanguage(language)}
            type='button'
          >
            {t(language === 'vi' ? 'language.vietnameseShort' : 'language.englishShort')}
          </button>
        )
      })}
    </div>
  )
}
