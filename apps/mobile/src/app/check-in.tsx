import { useRouter } from 'expo-router'
import { CheckInSheet } from '../components'

// Full-screen sheet opened from Home. Answers are saved on tap, so every way of closing keeps them.
const CheckInRoute = () => {
  const router = useRouter()
  return (
    <CheckInSheet
      onClose={() => router.back()}
      onNeedHelp={() => router.push('/need-help')}
      onSnapOrSay={(mode) => router.push({ pathname: '/snap', params: { mode, from: 'checkIn' } })}
    />
  )
}

export default CheckInRoute
