import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runExportCheck } from './exportFile'

// pnpm --filter @tothe100/e2e export:check <path to tothe100-export-YYYY-MM-DD.json> (export test plan section 5).
const file = process.argv[2]
if (!file) {
  console.log('Usage: pnpm --filter @tothe100/e2e export:check <tothe100-export-YYYY-MM-DD.json>')
  process.exit(2)
}
const healthErase = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'packages', 'platform-storage', 'src', 'healthErase.ts')
process.exit(runExportCheck(resolve(process.env.INIT_CWD ?? process.cwd(), file), healthErase))
