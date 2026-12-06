import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  controlConstraints,
  controlIssue,
  controlName,
  findFormControl,
  formControls,
  issueMessage,
  type FormIssue,
  type FormConstraints
} from '~/shared/lib/form-validation'

const noIssues: readonly FormIssue[] = []

/** Client and server issues stay as codes so changing VI/EN also updates visible errors. */
export function useFormValidation(serverIssues: readonly FormIssue[] = noIssues) {
  const { t } = useTranslation('common')
  const [constraints, setConstraints] = useState<Record<string, FormConstraints>>({})
  const [local, setLocal] = useState<FormIssue[]>([])
  const [dismissed, setDismissed] = useState({ source: serverIssues, fields: [] as string[] })
  const hidden = dismissed.source === serverIssues ? dismissed.fields : []
  const issues = [...serverIssues.filter((issue) => !hidden.includes(issue.path)), ...local]
  const messages: Record<string, string> = {}
  for (const issue of issues) {
    const message = issueMessage(issue, constraints[issue.path])
    messages[issue.path] = t(`formValidation.${message.key}`, 'values' in message ? message.values : {})
  }
  const clear = (name: string) => {
    setLocal((current) => current.filter((issue) => issue.path !== name))
    setDismissed((current) => ({
      source: serverIssues,
      fields: [...new Set([...(current.source === serverIssues ? current.fields : []), name])]
    }))
  }
  return {
    messages,
    clear,
    onChangeCapture: (event: FormEvent<HTMLFormElement>) => {
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      )
        clear(controlName(target))
    },
    validate: (element: HTMLFormElement, extra: FormIssue[] = []) => {
      setConstraints(
        Object.fromEntries(formControls(element).map((control) => [controlName(control), controlConstraints(control)]))
      )
      const next = formControls(element).flatMap((control) => {
        const path = controlName(control)
        const code = controlIssue(control, element)
        return path && code ? [{ path, code }] : []
      })
      next.push(...extra)
      setLocal(next)
      if (next[0]) findFormControl(element, next[0].path)?.focus()
      return next.length === 0
    }
  }
}
