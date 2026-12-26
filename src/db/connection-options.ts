import type { ConnectionOptions } from 'mysql2/promise'

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]'])

/** MySQL 8 hands over its RSA key without TLS only if allowed; on loopback nobody sits in between to swap it. */
export function connectionOptions(url: string): ConnectionOptions {
  return LOOPBACK.has(new URL(url).hostname)
    ? { uri: url, allowPublicKeyRetrieval: true }
    : { uri: url }
}
