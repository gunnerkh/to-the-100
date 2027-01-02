import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { ProgressScreen, type ProgressLink } from '../../components'

const hrefFor = (link: ProgressLink) => {
  switch (link.to) {
    case 'continueReview':
      return '/weekly-review'
    case 'changeAnswers':
      return { pathname: '/weekly-review', params: { mode: 'edit' } } as const
    case 'whyScoreMoved':
      return '/why-score-moved'
    case 'scoreConsent':
      return '/health-consent'
    case 'pastWeek':
      return { pathname: '/past-week/[day]', params: { day: link.day } } as const
  }
}

const ProgressRoute = () => {
  const router = useRouter()
  const [refreshKey, setRefreshKey] = useState(0)
  useFocusEffect(
    useCallback(() => {
      setRefreshKey((key) => key + 1)
    }, []),
  )
  return <ProgressScreen refreshKey={refreshKey} onOpen={(link) => router.push(hrefFor(link))} />
}

export default ProgressRoute
