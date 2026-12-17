/**
 * Error type with a stable, browser-safe code. Messages never contain a
 * credential, request header, or raw upstream body.
 */
export class PulseError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'PulseError'
    this.code = code
  }
}

/** Convert any thrown value into the small object the route may expose. */
export function toPublicError(error) {
  if (error instanceof PulseError) {
    return { code: error.code, message: error.message }
  }
  return { code: 'internal-error', message: 'Usage could not be read.' }
}
