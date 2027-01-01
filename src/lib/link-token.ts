import { createHash, randomBytes } from 'node:crypto'

/** Hex, because chat apps drop a trailing "-" or "_" when they detect links. */
export const newLinkToken = () => randomBytes(24).toString('hex')

/** Only the hash is stored, so a database leak does not expose working links. */
export const hashLinkToken = (token: string) => createHash('sha256').update(token).digest('hex')
