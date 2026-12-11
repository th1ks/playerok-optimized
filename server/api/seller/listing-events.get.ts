// A 204 tells existing EventSource clients to stop reconnecting to the retired local worker.
export default defineEventHandler(event => {
  if (!sessionToken(event)) throw createError({ statusCode: 401 })
  return sendNoContent(event)
})
