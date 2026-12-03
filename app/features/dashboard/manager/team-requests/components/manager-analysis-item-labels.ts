import type { TicketDecisionAnalysisResponseDtoDataAnalysis } from '~/shared/api/generated/model/ai-assist/ticketDecisionAnalysisResponseDtoDataAnalysis'

export function analysisItemIds(analysis: TicketDecisionAnalysisResponseDtoDataAnalysis): string[] {
  return Array.from(
    new Set([
      ...(analysis.pairs ?? []).flatMap((pair) => [pair.requestIdA, pair.requestIdB]),
      ...analysis.findings.map((item) => item.requestId),
      ...analysis.questions.map((item) => item.requestId),
      ...analysis.policyChecks.map((item) => item.requestId),
      ...analysis.facts.map((item) => item.requestId)
    ])
  )
}
