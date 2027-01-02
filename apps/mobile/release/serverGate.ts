import type { AppVariant } from './appIdentity'

/**
 * The server for each kind of build that may leave the team. Null: there is none yet, so these builds work on the phone
 * only. The address isn't a secret (every app holds it), but the key never goes here.
 * If the production server gets its own domain, a development build must be compared with its `supabase.co` address too.
 */
export type ServerList = Record<'preview' | 'production', string | null>
export const serverFor: ServerList = { preview: null, production: null }

const publicKeyStart = 'sb_publishable_'

const originOf = (address: string): string | null => {
  try {
    return new URL(address).origin
  } catch {
    return null
  }
}

/**
 * The server gate (RF-305): a build has both server settings or none, and only the public key. A preview or production
 * build uses exactly the server listed for it, so a store app never talks to the test server. A development build never
 * uses the production server. Local builds stay on a developer's machine and are not checked. Null: no problem.
 */
export const serverReleaseProblem = (variant: AppVariant, url: string | undefined, key: string | undefined, servers: ServerList = serverFor): string | null => {
  if (variant === 'local' || (!url && !key)) return null
  if (!url || !key) {
    const missing = url ? 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY' : 'EXPO_PUBLIC_SUPABASE_URL'
    return `${missing} is empty, but the other server setting is filled in: a ${variant} build would work without accounts. Set both, or neither.`
  }
  if (!key.startsWith(publicKeyStart)) return `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY does not start with ${publicKeyStart}. Only the public key may be in an app.`
  if (variant === 'development') {
    const isProductionServer = servers.production !== null && originOf(url) === originOf(servers.production)
    return isProductionServer ? `EXPO_PUBLIC_SUPABASE_URL is the production server. A development build uses a test server.` : null
  }
  const server = servers[variant]
  if (server === null) return `EXPO_PUBLIC_SUPABASE_URL is set, but no server is listed for a ${variant} build. Add it to serverFor in apps/mobile/release/serverGate.ts, or leave both server settings empty.`
  if (url !== server) return `EXPO_PUBLIC_SUPABASE_URL ("${url}") is not the server of a ${variant} build (${server}, in apps/mobile/release/serverGate.ts).`
  return null
}
