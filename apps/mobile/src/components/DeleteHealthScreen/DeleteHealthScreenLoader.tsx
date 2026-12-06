import { useEffect, useState } from 'react'
import { DeleteHealthScreen, type DeleteHealthScreenProps } from './DeleteHealthScreen'

export type DeleteHealthScreenLoaderProps = Omit<DeleteHealthScreenProps, 'isSignedIn'> & {
  // A local read (no network): true when this phone's data belongs to an account, so the delete also erases the
  // server copy (`createAppHasHealthServerCopy`).
  hasServerCopy: () => Promise<boolean>
}

// "Delete my health information" once the phone knows whether there is a server copy (RF-08). Until the read answers
// nothing is drawn, so step 1 never shows the phone-only words to someone whose server copy will be erased too. If the
// read fails, the signed-in words: naming the servers is safer than leaving them out.
export const DeleteHealthScreenLoader = ({ hasServerCopy, ...screenProps }: DeleteHealthScreenLoaderProps) => {
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(null)
  useEffect(() => {
    let isActive = true
    hasServerCopy().then(
      (value) => {
        if (isActive) setIsSignedIn(value)
      },
      () => {
        if (isActive) setIsSignedIn(true)
      },
    )
    return () => {
      isActive = false
    }
  }, [hasServerCopy])
  if (isSignedIn === null) return null
  return <DeleteHealthScreen {...screenProps} isSignedIn={isSignedIn} />
}
