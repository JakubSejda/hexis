import { defineConfig } from 'vitest/config'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const files = readdirSync(path.resolve(__dirname, 'src'), { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.test\.tsx?$/.test(f))
  .map((f) => `src/${f.split(path.sep).join('/')}`)
const usesDb = (file: string) =>
  /@\/db\/client|createConnection|DATABASE_URL/.test(
    readFileSync(path.resolve(__dirname, file), 'utf8')
  )

// A test that reaches the database without being detected above must fail, not flake.
const UNREACHABLE_DB = 'mysql://none:none@127.0.0.1:9/none'

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['src/tests/setup.ts'],
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: files.filter((f) => !usesDb(f)),
          env: { DATABASE_URL: UNREACHABLE_DB, TEST_DATABASE_URL: UNREACHABLE_DB },
          maxWorkers: '50%',
          sequence: { groupOrder: 0 },
        },
      },
      {
        extends: true,
        test: {
          name: 'db',
          include: files.filter(usesDb),
          // Integration tests share one database and mutate overlapping rows, so files run one at a time.
          fileParallelism: false,
          sequence: { groupOrder: 1 },
        },
      },
    ],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
