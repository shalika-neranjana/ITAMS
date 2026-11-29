import "server-only"

// Appwrite does not rate limit requests made with an API key, so limit here.
// Kept in memory: replace with a shared store if the app runs on more than one
// server or on serverless hosting.
const attempts = new Map<string, { count: number; resetAt: number }>()

const WINDOW_MS = 15 * 60 * 1000

/** Records an attempt and returns false once the limit is passed. */
export function allowAttempt(key: string, limit: number) {
  const now = Date.now()
  for (const [k, entry] of attempts) {
    if (entry.resetAt <= now) attempts.delete(k)
  }
  const entry = attempts.get(key) ?? { count: 0, resetAt: now + WINDOW_MS }
  entry.count += 1
  attempts.set(key, entry)
  return entry.count <= limit
}
