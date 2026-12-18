export function apiErrorMessage(err: unknown, fallback: string): string {
  const e = err as any
  return (
    e?.data?.message ||
    e?.data?.statusMessage ||
    e?.statusMessage ||
    e?.response?._data?.message ||
    e?.message ||
    fallback
  )
}

export function isNetworkError(err: unknown): boolean {
  const e = err as any
  return !e?.statusCode && !e?.status && !e?.data
}
