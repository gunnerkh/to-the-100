export type AccountRow = 'signOut' | 'signIn' | null

// Me's account row (architecture 5.3.3; RF-29): "Sign out" while signed in, "Sign in" while signed out in a build
// with a backend. That covers someone who chose to start on this phone, the mismatch screen's "Sign in with the
// earlier account", and a lost session. Nothing while the session is still being read, so the row never flips.
export const accountRowFor = (signedIn: boolean | null, canSignIn: boolean): AccountRow => {
  if (signedIn === null) return null
  if (signedIn) return 'signOut'
  return canSignIn ? 'signIn' : null
}
