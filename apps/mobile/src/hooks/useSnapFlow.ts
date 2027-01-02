import type { AppLocale, ImageKind } from '@tothe100/core-ai-extraction'
import { StorageError } from '@tothe100/platform-storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import { askAgainReasonOf, type AiConsentGate, type AiConsentStatus, type FailedHealthAnswer, type HealthText } from '../aiConsent'
import type { AiExtractClient, AiExtractRequest, AiExtractResponse, AiLimitKind, AiPlan, AiUnavailableReason } from '../aiExtractClient'
import { snapReading, type ConsentMarket } from '../consts'
import type { PauseReason } from '../healthConsent'
import type { CapturedPhoto, SnapCapture } from '../snapCapture'
import { canSaveSection, toSnapItems, type SnapItem, type SnapSource } from '../snapItems'

// Snap or say, from the first tap to the confirm screen (snap-confirm 2, 6 and 7). Counting is the server's job;
// the phone only asks `quota` first so the limit sheet shows before the camera opens, never after the work.

export type SnapServices = {
  // AI reading exists in this build: a backend is configured, or a development build uses the fake client (MF-07).
  // False: every tap shows the unavailable line, and neither consent screen is shown or recorded.
  isAvailable: boolean
  client: AiExtractClient
  capture: SnapCapture
  // The AI reading consent (snap-confirm 15): check 1, before the offline check and before anything is captured.
  consent: AiConsentGate
  timeZone: string
  newId: () => string
}

// What the user tapped, carried through the consent screen so "Agree and continue" goes straight on to it.
export type SnapStart = 'camera' | 'gallery' | 'voice'

export type SnapFailure =
  // Photo unreadable, vendor error or the 15-second time-out (7.2).
  | 'couldNotRead'
  // Voice not understood, or nothing found in what was said (7.2).
  | 'voiceNotUnderstood'
  // "We didn't find food or drinks in this photo." (7.2)
  | 'notFound'
  // The read worked and counted, but found only things the app can't save yet (`canSaveSection`).
  | 'leftOut'
  // The connection dropped while reading (7.1).
  | 'dropped'

export type SnapPhase =
  | { name: 'choose'; showsOfflineLine: boolean }
  // The AI reading consent screen (snap-confirm 15.2): asked on the user's own tap, before anything else. Also after
  // the server's `consent_required` (withdrawn on another phone, 7.3): the result is dropped and the read not counted.
  | { name: 'consent'; next: SnapStart; voiceText: string; market: ConsentMarket; reason: PauseReason | null; isSaving: boolean; hasSaveError: boolean }
  // Decision 44: without the health-data consent, the health-data consent screen comes first, then the AI one.
  // Declining it shows no AI screen and stores no AI row; the user goes back to where they were (consent ruling 3).
  | ({ name: 'healthConsent'; next: SnapStart; voiceText: string; isSaving: boolean; failedAnswer: FailedHealthAnswer } & HealthText)
  | { name: 'checking'; source: SnapSource }
  | { name: 'limit'; limitKind: AiLimitKind }
  // AI reading can't be used (no AI-logging consent, signed out, no backend): capture stays closed, "Choose foods"
  // still works. Nothing was sent or counted.
  | { name: 'unavailable'; reason: AiUnavailableReason }
  | { name: 'cameraOff' }
  | { name: 'voiceInput'; text: string }
  | { name: 'reading'; source: SnapSource; photo: CapturedPhoto | null; transcript: string | null; isSlow: boolean }
  | {
      name: 'confirm'
      source: SnapSource
      imageKind: ImageKind
      photo: CapturedPhoto | null
      transcript: string | null
      items: SnapItem[]
      // Something in the read can't be saved yet and isn't in `items` (`canSaveSection`).
      hasLeftOut: boolean
    }
  | { name: 'failed'; source: SnapSource; reason: SnapFailure; photo: CapturedPhoto | null; transcript: string | null }

export type SnapFlow = {
  phase: SnapPhase
  // From the last `quota` answer; null until it arrives. Only Free users see "This doesn't count…".
  plan: AiPlan | null
  takePhoto: () => void
  // From the camera-off view: the system photo picker, no camera permission needed.
  choosePhoto: () => void
  sayIt: () => void
  readTranscript: (text: string) => void
  cancelReading: () => void
  // "Try again" on a failed read.
  tryAgain: () => void
  backToChoose: () => void
  // "Agree and continue": stores the grant, then goes on to what was tapped (camera, gallery or the voice screen).
  agreeToAi: () => void
  // The secondary button: stores the "no" (15.3). Resolves when stored or failed: true when this screen is still open, and
  // it then opens the tap route. Nothing is captured, sent or counted.
  declineAi: () => Promise<boolean>
  // Health-data consent screen: "Agree and continue" stores the grant, then the AI consent screen (or, if AI reading
  // is somehow still granted, what was tapped).
  agreeToHealth: () => void
  // Its secondary button: stores the health-data "no". True when it is stored and this screen is still open: the user then
  // goes back to where they were. When it could not be stored the screen stays, with a line. No AI screen follows.
  declineHealth: () => Promise<boolean>
}

export type SnapFlowOptions = {
  services: SnapServices
  isOffline: boolean
  locale: AppLocale
  // Opens straight to the voice screen (the Drinks card microphone).
  startWith?: 'choose' | 'voice'
}

type ReadInput = { source: 'photo'; photo: CapturedPhoto } | { source: 'voice'; transcript: string }

const consentPhase = (next: SnapStart, voiceText: string, market: ConsentMarket, status: AiConsentStatus): SnapPhase => ({
  name: 'consent',
  next,
  voiceText,
  market,
  reason: askAgainReasonOf(status),
  isSaving: false,
  hasSaveError: false,
})

const healthConsentPhase = (next: SnapStart, voiceText: string, text: HealthText): SnapPhase => ({
  name: 'healthConsent',
  next,
  voiceText,
  ...text,
  isSaving: false,
  failedAnswer: null,
})

const isHealthConsentMissing = (error: unknown) => error instanceof StorageError && error.code === 'healthConsentRequired'

const failureFor = (source: SnapSource, response: AiExtractResponse): SnapFailure => {
  if (response.status === 'connection_lost') return 'dropped'
  if (response.status === 'not_found') return source === 'photo' ? 'notFound' : 'voiceNotUnderstood'
  return source === 'photo' ? 'couldNotRead' : 'voiceNotUnderstood'
}

export const useSnapFlow = ({ services, isOffline, locale, startWith = 'choose' }: SnapFlowOptions): SnapFlow => {
  const [phase, setPhaseState] = useState<SnapPhase>(() =>
    startWith === 'voice' && !isOffline ? { name: 'checking', source: 'voice' } : { name: 'choose', showsOfflineLine: false },
  )
  // ✕ works while an answer is being saved. What comes back afterwards counts only while that same screen is shown. Set with
  // the state, not on render: an answer can come back before the next render.
  const shownPhase = useRef(phase)
  const setPhase = useCallback((next: SnapPhase) => {
    shownPhase.current = next
    setPhaseState(next)
  }, [])
  // Each read gets a number; an answer for an older read (cancelled or timed out) is ignored.
  const readNumber = useRef(0)
  const controller = useRef<AbortController | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const isMounted = useRef(true)
  const [plan, setPlan] = useState<AiPlan | null>(null)

  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }

  const stopReading = useCallback(() => {
    readNumber.current += 1
    clearTimers()
    controller.current?.abort()
    controller.current = null
  }, [])

  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
      stopReading()
    }
  }, [stopReading])

  const setIfMounted = useCallback(
    (next: SnapPhase) => {
      if (isMounted.current) setPhase(next)
    },
    [setPhase],
  )

  const isStillShown = useCallback((asked: SnapPhase) => isMounted.current && shownPhase.current === asked, [])

  // The consent screens, health-data first when it is missing (decision 44). A storage error reading it is never taken
  // as consent: the health-data screen is shown and agreeing writes the row again.
  const askConsent = useCallback(
    async (next: SnapStart, voiceText: string, status: AiConsentStatus) => {
      const shown = shownPhase.current
      const [hasHealth, text] = await Promise.all([services.consent.hasHealthConsent().catch(() => false), services.consent.healthText()])
      if (isStillShown(shown)) setPhase(hasHealth ? consentPhase(next, voiceText, text.market, status) : healthConsentPhase(next, voiceText, text))
    },
    [isStillShown, services, setPhase],
  )

  // The server has no "yes" (answered or moved on another phone, or not synced): no error, the photo is released, and the
  // consent screen opens; agreeing goes back to the same capture (snap-confirm 7.3, 15.4).
  const askAfterRefusal = useCallback(
    async (next: SnapStart, voiceText: string) => {
      const shown = shownPhase.current
      const status = await services.consent.statusAfterRefusal().catch(() => 'needed' as const)
      if (isStillShown(shown)) await askConsent(next, voiceText, status)
    },
    [askConsent, isStillShown, services],
  )

  const read = useCallback(
    (input: ReadInput) => {
      stopReading()
      const number = readNumber.current
      const abort = new AbortController()
      controller.current = abort
      const photo = input.source === 'photo' ? input.photo : null
      const transcript = input.source === 'voice' ? input.transcript : null
      const isCurrent = () => isMounted.current && readNumber.current === number
      setPhase({ name: 'reading', source: input.source, photo, transcript, isSlow: false })
      timers.current = [
        setTimeout(() => {
          if (isCurrent() && shownPhase.current.name === 'reading') setPhase({ ...shownPhase.current, isSlow: true })
        }, snapReading.slowAfterMs),
        // After 15 seconds the read is given up; the server finishes it as not counted.
        setTimeout(() => {
          if (!isCurrent()) return
          stopReading()
          setPhase({ name: 'failed', source: input.source, reason: input.source === 'photo' ? 'couldNotRead' : 'voiceNotUnderstood', photo, transcript })
        }, snapReading.timeoutMs),
      ]
      const request: AiExtractRequest =
        input.source === 'photo'
          ? { kind: 'meal_photo', image: { mimeType: input.photo.mimeType, base64: input.photo.base64 }, timeZone: services.timeZone, locale }
          : { kind: 'voice', transcript: input.transcript, timeZone: services.timeZone, locale }

      const next = input.source === 'photo' ? 'camera' : 'voice'
      const finish = async (response: AiExtractResponse) => {
        if (!isCurrent()) return
        clearTimers()
        controller.current = null
        if (response.status === 'cancelled') return
        if (response.status === 'unavailable' && response.reason === 'consent_required') {
          await askAfterRefusal(next, transcript ?? '')
          return
        }
        if (response.status === 'unavailable') {
          setPhase({ name: 'unavailable', reason: response.reason })
          return
        }
        if (response.status === 'limit_reached') {
          // The server refused (for example another phone used the last read): the limit sheet, not an error.
          setPhase({ name: 'limit', limitKind: response.limitKind })
          return
        }
        if (response.status === 'ok') {
          // AI reading may have been turned off while this was read (RF-172): then the result isn't used.
          const status = await services.consent.status().catch(() => 'needed' as const)
          if (!isCurrent()) return
          if (status !== 'granted') {
            await askConsent(next, transcript ?? '', status)
            return
          }
          const items = response.result.items.filter((item) => canSaveSection(item.section))
          const hasLeftOut = items.length < response.result.items.length
          if (hasLeftOut && items.length === 0) {
            setPhase({ name: 'failed', source: input.source, reason: 'leftOut', photo, transcript })
            return
          }
          setPhase({
            name: 'confirm',
            source: input.source,
            imageKind: response.result.imageKind,
            photo,
            transcript,
            items: toSnapItems(items, services.newId),
            hasLeftOut,
          })
          return
        }
        setPhase({ name: 'failed', source: input.source, reason: failureFor(input.source, response), photo, transcript })
      }
      services.client.extract(request, abort.signal).then(finish, () => finish({ status: 'connection_lost' }))
    },
    [askAfterRefusal, askConsent, locale, services, stopReading, setPhase],
  )

  // Check 2 and 3 of snap-confirm 2.1: online, then the limit. A failed quota call lets the read go ahead;
  // the server still refuses over the limit.
  const checkBefore = useCallback(
    async (source: SnapSource): Promise<boolean> => {
      if (isOffline) {
        setPhase({ name: 'choose', showsOfflineLine: true })
        return false
      }
      setPhase({ name: 'checking', source })
      // A consent decision still in the outbox goes to the server first, or `ai-extract` would refuse (15.1).
      await services.consent.beforeRead()
      const quota = await services.client.quota(services.timeZone).catch(() => ({ status: 'error' as const }))
      if (quota.status === 'offline') {
        setIfMounted({ name: 'choose', showsOfflineLine: true })
        return false
      }
      if (quota.status === 'unavailable' && quota.reason === 'consent_required') {
        await askAfterRefusal(source === 'photo' ? 'camera' : 'voice', '')
        return false
      }
      // No session or no backend: the camera and microphone never open (compliance 3.3).
      if (quota.status === 'unavailable') {
        setIfMounted({ name: 'unavailable', reason: quota.reason })
        return false
      }
      if (quota.status === 'ok' && isMounted.current) setPlan(quota.quota.plan)
      if (quota.status === 'ok' && !quota.quota.canRead) {
        setIfMounted({ name: 'limit', limitKind: quota.quota.limitKind })
        return false
      }
      return isMounted.current
    },
    [askAfterRefusal, isOffline, services, setIfMounted, setPhase],
  )

  const capturePhoto = useCallback(
    async (how: 'camera' | 'gallery') => {
      const result = how === 'camera' ? await services.capture.takePhoto() : await services.capture.choosePhoto()
      if (!isMounted.current) return
      if (result.status === 'ok') {
        read({ source: 'photo', photo: result.photo })
        return
      }
      if (result.status === 'denied') {
        setPhase({ name: 'cameraOff' })
        return
      }
      if (result.status === 'failed') {
        setPhase({ name: 'failed', source: 'photo', reason: 'couldNotRead', photo: null, transcript: null })
        return
      }
      setPhase({ name: 'choose', showsOfflineLine: false })
    },
    [read, services, setPhase],
  )

  // After consent: checks 2 and 3, then the camera, the photo picker or the voice screen.
  const proceed = useCallback(
    async (next: SnapStart, voiceText: string) => {
      if (next === 'voice') {
        if (await checkBefore('voice')) setIfMounted({ name: 'voiceInput', text: voiceText })
        return
      }
      if (await checkBefore('photo')) await capturePhoto(next)
    },
    [capturePhoto, checkBefore, setIfMounted],
  )

  // Check 1 (snap-confirm 2.1 and 15.1): the AI consent, before the offline check, so it can be given offline. A
  // storage error is never taken as consent: the screen is shown and agreeing writes the row again.
  const hasConsent = useCallback(
    async (next: SnapStart, voiceText: string): Promise<boolean> => {
      const status = await services.consent.status().catch(() => 'needed' as const)
      if (!isMounted.current) return false
      if (status === 'granted') return true
      await askConsent(next, voiceText, status)
      return false
    },
    [askConsent, services],
  )

  // A build without AI reading (MF-07, Hirao) stops before the consent check: no consent screen for a vendor this build
  // doesn't have, and nothing recorded. With AI reading the order stays consent first, so it can be given offline.
  const isStarting = useRef(false)
  const start = useCallback(
    (next: SnapStart, voiceText = '') => {
      if (!services.isAvailable) {
        setPhase({ name: 'unavailable', reason: 'not_configured' })
        return
      }
      // A second tap in the same moment would open the camera twice.
      if (isStarting.current) return
      isStarting.current = true
      void (async () => {
        if (await hasConsent(next, voiceText)) await proceed(next, voiceText)
      })().finally(() => {
        isStarting.current = false
      })
    },
    [hasConsent, proceed, services, setPhase],
  )

  const takePhoto = useCallback(() => start('camera'), [start])
  const choosePhoto = useCallback(() => start('gallery'), [start])
  const openVoice = useCallback((text: string) => start('voice', text), [start])
  const sayIt = useCallback(() => openVoice(''), [openVoice])

  // The Drinks card microphone opens straight on the voice screen, after the same checks (consent first).
  const startedVoice = useRef(false)
  useEffect(() => {
    if (startWith !== 'voice' || startedVoice.current) return
    startedVoice.current = true
    openVoice('')
  }, [openVoice, startWith])

  // The answer was not stored. The health-data consent was withdrawn meanwhile (another phone, Me): ask for it first. Or
  // another country was saved: its text is shown then, with an empty box and the reason as it is now.
  const showFailedAiAnswer = useCallback(
    async (asked: Extract<SnapPhase, { name: 'consent' }>, error: unknown) => {
      const [text, reason] = await Promise.all([
        services.consent.healthText(),
        services.consent.status().then(askAgainReasonOf, () => asked.reason),
      ])
      const next: SnapPhase = isHealthConsentMissing(error)
        ? healthConsentPhase(asked.next, asked.voiceText, text)
        : { ...asked, market: text.market, reason, isSaving: false, hasSaveError: true }
      if (isStillShown(asked)) setPhase(next)
    },
    [isStillShown, services, setPhase],
  )

  // In these answers and "Try again", `shownPhase` is ahead of `phase` for a second tap in the same moment.
  const agreeToAi = useCallback(() => {
    if (phase.name !== 'consent' || phase.isSaving || shownPhase.current !== phase) return
    const asked = { ...phase, isSaving: true, hasSaveError: false }
    setPhase(asked)
    void (async () => {
      try {
        await services.consent.decide(true, locale, asked.market)
      } catch (error) {
        await showFailedAiAnswer(asked, error)
        return
      }
      if (isStillShown(asked)) await proceed(asked.next, asked.voiceText)
    })()
  }, [isStillShown, locale, phase, proceed, services, setPhase, showFailedAiAnswer])

  const declineAi = useCallback(async () => {
    if (phase.name !== 'consent' || phase.isSaving || shownPhase.current !== phase) return false
    const asked = { ...phase, isSaving: true, hasSaveError: false }
    setPhase(asked)
    try {
      await services.consent.decide(false, locale, asked.market)
    } catch (error) {
      // An old "yes" may only wait for its country, or still be used by another phone: the screen stays (RF-172).
      await showFailedAiAnswer(asked, error)
      return false
    }
    return isStillShown(asked)
  }, [isStillShown, locale, phase, services, setPhase, showFailedAiAnswer])

  const agreeToHealth = useCallback(() => {
    if (phase.name !== 'healthConsent' || phase.isSaving || shownPhase.current !== phase) return
    const asked: SnapPhase = { ...phase, isSaving: true, failedAnswer: null }
    setPhase(asked)
    void (async () => {
      try {
        await services.consent.answerHealth({ granted: true, market: asked.market, language: locale })
      } catch {
        // Another market may have been saved meanwhile: its text is shown then, with an empty box.
        const text = await services.consent.healthText()
        if (isStillShown(asked)) setPhase({ ...asked, ...text, isSaving: false, failedAnswer: 'yes' })
        return
      }
      // Turning health on never restores AI reading (consent ruling 3), so this is the AI screen in practice.
      const status = await services.consent.status().catch(() => 'needed' as const)
      if (!isStillShown(asked)) return
      if (status === 'granted') await proceed(asked.next, asked.voiceText)
      else setPhase(consentPhase(asked.next, asked.voiceText, asked.market, status))
    })()
  }, [isStillShown, locale, phase, proceed, services, setPhase])

  const declineHealth = useCallback(async () => {
    if (phase.name !== 'healthConsent' || phase.isSaving || shownPhase.current !== phase) return false
    const asked: SnapPhase = { ...phase, isSaving: true, failedAnswer: null }
    setPhase(asked)
    try {
      await services.consent.answerHealth({ granted: false, market: asked.market, language: locale })
    } catch {
      // The old "yes" may only be paused, and changing the country back would turn health on again: the screen stays.
      const text = await services.consent.healthText()
      if (isStillShown(asked)) setPhase({ ...asked, ...text, isSaving: false, failedAnswer: 'no' })
      return false
    }
    return isStillShown(asked)
  }, [isStillShown, locale, phase, services, setPhase])

  const readTranscript = useCallback(
    (text: string) => {
      const transcript = text.trim()
      if (transcript.length === 0 || shownPhase.current.name === 'reading') return
      if (isOffline) {
        setPhase({ name: 'choose', showsOfflineLine: true })
        return
      }
      // The self-harm check (need-help.md 4) runs in SnapScreen on this same final text, before this. On a match this
      // is not called at all (SF1): the sheet opens, even offline, and nothing is sent.
      read({ source: 'voice', transcript })
    },
    [isOffline, read, setPhase],
  )

  const cancelReading = useCallback(() => {
    // Before the result, Cancel doesn't count (the server finishes the read as cancelled).
    stopReading()
    setPhase({ name: 'choose', showsOfflineLine: false })
  }, [stopReading, setPhase])

  const tryAgain = useCallback(() => {
    if (phase.name !== 'failed' || shownPhase.current !== phase) return
    if (phase.reason === 'dropped') {
      // Reuses the photo or text still in memory; no new capture (7.1).
      if (phase.photo) read({ source: 'photo', photo: phase.photo })
      else if (phase.transcript) read({ source: 'voice', transcript: phase.transcript })
      return
    }
    if (phase.source === 'voice') {
      openVoice(phase.transcript ?? '')
      return
    }
    takePhoto()
  }, [openVoice, phase, read, takePhoto])

  const backToChoose = useCallback(() => {
    stopReading()
    setPhase({ name: 'choose', showsOfflineLine: false })
  }, [stopReading, setPhase])

  return { phase, plan, takePhoto, choosePhoto, sayIt, readTranscript, cancelReading, tryAgain, backToChoose, agreeToAi, declineAi, agreeToHealth, declineHealth }
}
