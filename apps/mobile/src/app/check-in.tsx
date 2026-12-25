import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { takeCheckInFoodCardRequest } from '../checkInFoodFocus'
import { CheckInSheet } from '../components'

// Full-screen sheet opened from Home. Answers are saved on tap, so every way of closing keeps them.
const CheckInRoute = () => {
  const router = useRouter()
  // "Choose foods instead" on Snap or say lands here at the Food card (MF-13), when opened and when Snap closes over it.
  const [focusFoodRequest, setFocusFoodRequest] = useState(0)
  useFocusEffect(
    useCallback(() => {
      if (takeCheckInFoodCardRequest()) setFocusFoodRequest((value) => value + 1)
    }, []),
  )
  return (
    <CheckInSheet
      focusFoodRequest={focusFoodRequest}
      onClose={() => router.back()}
      onFinished={() => router.replace('/check-in-finished')}
      onNeedHelp={() => router.push('/need-help')}
      onSnapOrSay={(mode) => router.push({ pathname: '/snap', params: { mode, from: 'checkIn' } })}
    />
  )
}

export default CheckInRoute
