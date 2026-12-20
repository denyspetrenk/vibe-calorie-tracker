import type { AiUsage } from '~~/shared/types'

export default defineEventHandler((event): { usage: AiUsage } => {
  const user = requireUser(event)
  return { usage: aiUsageSummary(user.id, event) }
})
