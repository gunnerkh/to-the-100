import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useMemo } from 'react'
import { SnapScreen } from '../components'
import { requestCheckInFoodCard } from '../checkInFoodFocus'
import { useCheckIn, type CheckInToastPlace } from '../hooks'
import { createNeedHelpServices } from '../needHelpServices'
import { createAppSnapServices } from '../snapServices'

// Snap or say, a full-screen modal. Opened from Home ("Snap or say a meal"), the check-in Food card, or the Drinks
// card microphone (`mode=voice`). `from=checkIn` returns to the check-in, which shows what the log filled in.
const SnapRoute = () => {
  const router = useRouter()
  const navigation = useNavigation()
  const { mode, from } = useLocalSearchParams<{ mode?: string; from?: string }>()
  const services = useMemo(() => createAppSnapServices(), [])
  const needHelpServices = useMemo(() => createNeedHelpServices(), [])
  const { showToast } = useCheckIn()
  const isFromCheckIn = from === 'checkIn'
  // From the check-in, a message about the log shows on the sheet the user goes back to, not on Home under it. After ✕ the
  // sheet can be closed too by the time the save ends.
  const messagePlace = (): CheckInToastPlace => {
    const isCheckInOpen = navigation.getState()?.routes.some(({ name }) => name === 'check-in') ?? false
    return isFromCheckIn && isCheckInOpen ? 'checkInSheet' : 'home'
  }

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
      // TODO(Sulaman): pass onSeePlus once the paywall is built.
      onSaved={() => showToast('snapSaved', messagePlace())}
      messagePlace={messagePlace}
    />
  )
}

export default SnapRoute
