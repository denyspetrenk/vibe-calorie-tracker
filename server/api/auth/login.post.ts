export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const user = authenticate(body?.username, body?.password)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid credentials', message: 'Wrong username or password.' })
  }
  createSession(event, user.id)
  return { user }
})
