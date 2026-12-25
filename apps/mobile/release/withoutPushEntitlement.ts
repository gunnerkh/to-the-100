import { withEntitlementsPlist, type ConfigPlugin } from 'expo/config-plugins'

/**
 * Keeps the iOS push entitlement out of every build (RF-197). Version 1 reminders are local only (notifications rule 5).
 * `expo prebuild` applies the expo-notifications plugin by itself because the package is installed, and that adds
 * `aps-environment`. A free Apple account can't sign it. app.config.ts adds this change before Expo adds its own, and
 * they run in the reverse order, so this one has the last word. It also cleans an iOS folder made before.
 */
export const withoutPushEntitlement: ConfigPlugin = (config) =>
  withEntitlementsPlist(config, (mod) => {
    delete mod.modResults['aps-environment']
    return mod
  })
