// English is the source language. Every other locale must have exactly these keys.
export const en = {
  app: {
    name: 'To-the-100',
  },
  tabs: {
    home: 'Home',
    progress: 'Progress',
    family: 'Family',
    me: 'Me',
  },
  // Development builds only: the health data check for the device test sheet (docs/qa/device-test-sheet.md).
  debugHealth: {
    title: 'Health data check',
    openLink: 'Health data check (testing)',
    intro: 'For device testing only. Health data stays on this phone unless you share the summary.',
    loading: 'Reading health data…',
    errorTitle: 'Health data could not be read',
    errorBody: 'Try again. If it happens again, write down the steps on the device test sheet.',
    buttons: {
      connect: 'Connect health data',
      install: 'Install Health Connect',
      openSettings: 'Open settings',
      retry: 'Try again',
      reload: 'Read again',
      share: 'Share summary',
    },
    sections: {
      access: 'Access',
      steps: 'Steps, last {days} days',
      sleep: 'Sleep, last {days} nights',
      sources: 'Data sources',
      details: 'Details',
    },
    state: {
      granted: 'Connected',
      deniedOrUnknownIos: 'Not connected, or nothing recorded yet',
      deniedOrUnknownAndroid: 'Not connected',
      notInstalled: 'Health Connect is not installed',
      unsupported: 'Not available on this phone',
    },
    hints: {
      settings: 'You can change access in the phone settings.',
      iosPrivacy: 'iPhone does not tell apps whether access is off, so this also shows when nothing is recorded.',
      install: 'Install Health Connect from Google Play, then come back to this screen.',
    },
    access: {
      stepsAllowed: 'Steps: allowed',
      stepsNotAllowed: 'Steps: not allowed',
      sleepAllowed: 'Sleep: allowed',
      sleepNotAllowed: 'Sleep: not allowed',
    },
    coverage: {
      daysWithSteps: 'Days with any steps: {count} of {total} ({percent}%)',
      daysAtLeast: 'Days with {threshold} steps or more: {count} of {total} ({percent}%)',
      nightsWithSleep: 'Nights with sleep: {count} of {total} ({percent}%)',
    },
    day: {
      steps: '{date}: {steps, plural, one {# step} other {# steps}}',
      nothing: '{date}: nothing recorded',
    },
    night: {
      asleep: '{date}: {hours} h {minutes} min asleep',
      inBed: '{date}: {hours} h {minutes} min in bed',
      nothing: '{date}: no sleep recorded',
    },
    sources: {
      steps: 'Steps',
      sleep: 'Sleep',
      stepsLine: 'Steps: {names}',
      sleepLine: 'Sleep: {names}',
      none: 'None found',
      builtInDevice: 'Apple device (built-in sensor)',
    },
    details: {
      platformIos: 'Platform: iOS (Apple Health)',
      platformAndroid: 'Platform: Android (Health Connect)',
      osVersion: 'System version: {version}',
      appVersion: 'App version: {version}',
      timeZone: 'Time zone: {timeZone}',
      readAt: 'Read at: {time}',
    },
    export: {
      title: 'To-the-100 health data check',
      noDailyValues: 'Per-day values are not included.',
    },
  },
} as const
