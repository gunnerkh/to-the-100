import { useLocalSearchParams, useRouter } from 'expo-router'
import { useMemo } from 'react'
import { SnapScreen } from '../components'
import { requestCheckInFoodCard } from '../checkInFoodFocus'
import { useCheckIn } from '../hooks'
import { createNeedHelpServices } from '../needHelpServices'
import { createAppSnapServices } from '../snapServices'
import { notBuiltHref } from '../notBuiltTarget'

// Snap or say, a full-screen modal. Opened from Home ("Snap or say a meal"), the check-in Food card, or the Drinks
// card microphone (`mode=voice`). `from=checkIn` returns to the check-in, which shows what the log filled in.
const SnapRoute = () => {
  const router = useRouter()
  const { mode, from } = useLocalSearchParams<{ mode?: string; from?: string }>()
  const services = useMemo(() => createAppSnapServices(), [])
  const needHelpServices = useMemo(() => createNeedHelpServices(), [])
  const { showToast } = useCheckIn()
  const isFromCheckIn = from === 'checkIn'

  return (
    <SnapScreen
      services={services}
      needHelpServices={needHelpServices}
      startWith={mode === 'voice' ? 'voice' : 'choose'}
      onClose={() => router.back()}
      // The check-in lands on the Food card, from Home and from the card itself (MF-13).
      onChooseFoods={() => {
        requestCheckInFoodCard()
        if (isFromCheckIn) router.back()
        else router.replace('/check-in')
      }}
      // TODO(Sulaman): the paywall is not built; the stub says so.
      onSeePlus={() => router.replace(notBuiltHref('paywall'))}
      onSaved={() => {
        // From the check-in, "Saved to today." shows on the sheet the user goes back to, not on Home under it.
        showToast('snapSaved', isFromCheckIn ? 'checkInSheet' : 'home')
        router.back()
      }}
    />
  )
}

export default SnapRoute
