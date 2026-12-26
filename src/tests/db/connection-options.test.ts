import { describe, it, expect } from 'vitest'
import { connectionOptions } from '@/db/connection-options'

describe('connectionOptions', () => {
  it.each(['127.0.0.1', 'localhost', '[::1]'])('allows key retrieval on loopback (%s)', (host) => {
    const url = `mysql://u:p@${host}:3306/hexis`
    expect(connectionOptions(url)).toEqual({ uri: url, allowPublicKeyRetrieval: true })
  })

  it.each(['db.example.com', '127.0.0.1.example.com', 'mysql'])(
    'leaves the driver default for a remote host (%s)',
    (host) => {
      const url = `mysql://u:p@${host}:3306/hexis`
      expect(connectionOptions(url)).toEqual({ uri: url })
    }
  )
})
