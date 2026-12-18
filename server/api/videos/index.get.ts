export default defineEventHandler((event) => {
  const user = requireUser(event)
  const rows = useDb().prepare('SELECT * FROM videos WHERE user_id = ? ORDER BY id ASC').all(user.id) as Record<string, any>[]
  return { videos: rows.map(mapVideoRow) }
})
