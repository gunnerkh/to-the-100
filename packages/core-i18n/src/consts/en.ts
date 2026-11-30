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
    a11y: {
      // new: spoken tab label on iOS (VoiceOver adds "button" and "selected" itself)
      label: '{label}, tab, {position} of {count}',
    },
  },
  // Keys from docs/localisation/string-inventory.md; the "Fixed English" column is used where it has one.
  // Keys marked "new" in a comment are not in the inventory yet (Seima to add and confirm).
  common: {
    continue: 'Continue',
    skip: 'Skip',
    notNow: 'Not now',
    looksRight: 'Looks right',
    whyWeAsk: 'Why we ask',
    yes: 'Yes',
    no: 'No',
    notSure: 'Not sure',
    readMore: 'Read more',
    saved: 'Saved',
    pickTime: 'Choose a time',
    makeItMyFocus: 'Make it my focus',
    // new
    back: 'Back',
    tryAgain: 'Try again',
    loading: 'Loading…',
    // new
    close: 'Close',
    stepper: {
      decrease: 'Less: {label}',
      increase: 'More: {label}',
      notSet: 'Not set',
    },
  },
  term: {
    pillar: {
      activity: 'Activity',
      fitness: 'Fitness and strength',
      sleep: 'Sleep',
      body: 'Body',
      food: 'Food',
      smokeFree: 'Smoke-free',
      alcohol: 'Alcohol',
      mood: 'Mood',
      familyFriends: 'Family and friends',
      purpose: 'Purpose',
      healthNumbers: 'Health numbers',
    },
    level: {
      gettingStarted: 'Getting started',
      good: 'Good',
      great: 'Great',
    },
    mood: {
      veryLow: 'Very low',
      low: 'Low',
      okay: 'Okay',
      happy: 'Happy',
      veryHappy: 'Very happy',
      question: 'How do you feel today?',
    },
  },
  // Daily check-in (docs/design/daily-check-in.md 1.0, Halimat). Keys and AZ/JA drafts from Seima's check-in-strings.md (PR #43).
  checkIn: {
    sheet: {
      title: 'Check-in',
      closeA11yLabel: 'Close check-in',
    },
    done: 'Done',
    doneToast: 'Check-in done. See you tomorrow.',
    changesSaved: 'Changes saved.',
    progress: '{answered} of {total} answered',
    progressA11yLabel: '{answered} of {total} questions answered',
    nothingAnswered: 'Answer any question to save it, or close to come back later.',
    saveError: "Your last answer wasn't saved. Try again.",
    loadError: "Your check-in can't be opened right now. Try again.",
    editHint: 'You can change these until tomorrow morning.',
    editHintMorning: 'You can change these until {time}.',
    clear: 'Clear',
    clearA11yLabel: 'Clear {card} answer',
    cardName: {
      sleep: 'sleep',
      mood: 'mood',
      drinks: 'alcohol',
      food: 'food',
      smokeFree: 'smoke-free',
    },
    dayTag: {
      yesterday: 'Yesterday · {date}',
    },
    sleep: {
      title: 'Last night',
      confirm: 'Did you sleep from about {start} to {end}?',
      confirmed: 'Slept {start} to {end}',
      change: 'Change',
      fellAsleep: 'Fell asleep',
      wokeUp: 'Woke up',
      rested: 'How rested do you feel?',
      rested1: 'Very tired',
      rested2: 'Tired',
      rested3: 'Okay',
      rested4: 'Rested',
      rested5: 'Very rested',
    },
    mood: {
      affectingQuestion: "What's affecting your mood?",
      work: 'Work',
      sleep: 'Sleep',
      family: 'Family',
      health: 'Health',
      money: 'Money',
      other: 'Other',
    },
    drinks: {
      title: 'Alcohol today',
      titleYesterday: 'Alcohol yesterday',
      none: 'None',
      threeOrMore: '3 or more',
      // HW: every "1 drink" size is 10 g of pure alcohol (glossary G52); sizes (verify)
      helper: '1 drink = a small beer (250 ml), a small glass of wine (100 ml) or a single shot (30 ml)',
      countLabel: 'Number of drinks',
      voiceA11yLabel: 'Say your drinks',
      sizesLink: 'See drink sizes',
      oneDrinkTitle: '1 drink (about 10 g of alcohol)',
      // HW: 10 g each (glossary G52); placeholder text until the drink pictures exist
      oneDrinkExamples: 'Beer 5% 250 ml · wine 12% 100 ml · spirits 40% 30 ml',
      containersTitle: 'Common sizes',
      containerCounts: '330 ml beer can: about 1.3 · 350 ml can: about 1.4 · 500 ml beer: about 2 · 150 ml glass of wine: about 1.4',
    },
    food: {
      question: 'What did you eat today?',
      questionYesterday: 'What did you eat yesterday?',
      vegetables: 'Vegetables',
      fruit: 'Fruit',
      wholeGrains: 'Whole grains',
      beansSoy: 'Beans or soy',
      nutsSeeds: 'Nuts or seeds',
      fish: 'Fish or seafood',
      healthyOils: 'Healthy oils',
      noneOfThese: 'None of these',
      limitQuestion: 'Any of these today?',
      limitQuestionYesterday: 'Any of these yesterday?',
      limitHelper: 'Processed meat, sugary drinks, fried or fast food, sweets or pastries, very salty food',
      processedMeat: 'Processed meat',
      sugaryDrinks: 'Sugary drinks',
      friedFast: 'Fried or fast food',
      sweets: 'Sweets or pastries',
      verySalty: 'Very salty food',
      limitPick: 'Tap the ones you had.',
      snapOrSay: 'Snap or say a meal',
      snapComingSoon: "Snap or say isn't ready yet. Tap the answers instead.",
    },
    smokeFree: {
      question: 'Smoke-free today?',
      questionYesterday: 'Smoke-free yesterday?',
      slipped: 'I slipped',
      slippedReply: "That's okay. Every smoke-free day still counts.",
    },
    extras: {
      question: 'Anything extra today?',
      // Not "hədəf" in AZ: reserved for focus (glossary G41)
      water: 'Water goal',
      sunscreen: 'Sunscreen',
      outdoors: 'Time outdoors',
      sauna: 'Sauna',
      mindful: 'Mindful minutes',
      hobby: 'Time for a hobby',
    },
  },
  // Home with a score (docs/design/home-and-pillars.md build spec, score display rules). Keys after doneMessage are new.
  home: {
    todayTitle: 'Today',
    checkInLabel: 'Check-in',
    questions: '{count, plural, one {# question} other {# questions}}',
    questionsLeft: '{count, plural, one {# question left} other {# questions left}}',
    checkInDone: 'Done',
    checkInRowA11yLabel: 'Check-in, {value}',
    checkInDoneA11yLabel: 'Check-in, done. Change answers',
    startCheckIn: 'Start check-in',
    finishCheckIn: 'Finish check-in',
    doneMessage: 'All done for today. See you tomorrow.',
    greeting: {
      morning: 'Good morning',
      afternoon: 'Good afternoon',
      evening: 'Good evening',
      welcomeBack: 'Welcome back',
    },
    offline: 'Offline · will sync',
    score: {
      label: 'To-the-100 score',
      outOf100: 'out of 100',
      // Inside the segmented ring, under the big number: "5" then "of 11"
      ringTotal: 'of {total}',
      building: 'Building your score · add {missing, plural, one {# more area} other {# more areas}}',
      baseline: 'Building your baseline · day {day} of {total}',
      waiting: {
        sat: 'First comparison after your review on Saturday',
        sun: 'First comparison after your review on Sunday',
        mon: 'First comparison after your review on Monday',
      },
      updated: 'Scoring updated',
      seeWhatChanged: 'See what changed',
      trendUp: '{count} higher than last week',
      trendSame: 'Same as last week',
      trendDown: '{count} lower than last week',
      seeWhy: 'See why',
      off: 'Your score is off · Turn it on',
      areas: '{count} of {total} areas · How it works',
      howItWorks: 'How it works',
      loadingA11yLabel: 'Loading your score',
      a11y: {
        number: 'To-the-100 score {score} out of 100.',
        baseline: 'Building your baseline, day {day} of {total}.',
        waiting: {
          sat: 'First comparison after your review on Saturday.',
          sun: 'First comparison after your review on Sunday.',
          mon: 'First comparison after your review on Monday.',
        },
        updated: 'Scoring updated.',
        trendUp: '{count} higher than last week.',
        trendSame: 'Same as last week.',
        trendDown: '{count} lower than last week.',
        areas: '{count} of {total} areas measured.',
        building:
          'To-the-100 score not shown yet. {count} of {total} areas measured. Add {missing, plural, one {# more area} other {# more areas}} to see your score.',
        off: 'To-the-100 score is off. Turn it on',
      },
    },
    review: {
      card: 'Your weekly review is ready · about 1 minute',
      a11yLabel: 'Your weekly review is ready, about 1 minute',
    },
    sleepLabel: 'Sleep',
    sleepValue: '{hours} h {minutes} min',
    sleepConfirm: 'Confirm in check-in',
    stepsLabel: 'Steps',
    // Both numbers are already formatted for the language ("6,240 / 8,000")
    stepsValue: '{steps} / {goal}',
    stepsNotInYet: 'Not in yet',
    stepsNoData: 'No step data',
    checkSettings: 'Check settings',
    rowA11yLabel: '{label}, {value}',
    snapOrSay: 'Snap or say a meal',
    snapComingSoon: "Snap or say isn't ready yet.",
    focus: {
      title: "This week's focus · {area}",
      titleNone: "This week's focus",
      days: '{done} of {target} days',
      startsToday: '{done} of {target} days · starts today',
      reached: '{done} of {target} days · done for this week',
      pick: 'Pick one small step for this week.',
      choose: 'Choose a focus',
      a11yLabel: "This week's focus, {area}. {progress}.",
    },
    areas: {
      title: 'Your areas',
      group: {
        physical: 'Physical',
        dailyHabits: 'Daily habits',
        mindPeople: 'Mind and people',
      },
      levelA11yLabel: '{area}, {level}',
      notAddedA11yLabel: '{area}, not added yet',
      quitPlan: 'Quit plan',
      quitPlanA11yLabel: '{area}. Quit plan',
    },
    // Development stub for screens Home links to that are not built yet
    notBuilt: {
      title: "This part isn't built yet",
      body: 'It comes in a later build.',
    },
  },
  // Need help? (docs/design/need-help.md 0.4, section 7.1: EN approved by Dr. Fatima). Keys marked new are not in 7.1.
  help: {
    link: 'Need help?',
    title: "You don't have to go through this alone",
    emergency: {
      text: "If you're in danger now, call {number}.",
      button: 'Call {number}',
      police: 'Call {number} (police)',
    },
    lines: {
      heading: 'Talk to someone',
    },
    card: {
      call: 'Call',
      text: 'Text',
      chat: 'Chat online',
      // new: screen reader labels, so each card's buttons say which service they reach
      callA11yLabel: 'Call {name}',
      textA11yLabel: 'Text {name}',
      chatA11yLabel: 'Chat online with {name}',
      open24: 'Open 24 hours',
      // new
      hours: '{opens}–{closes}',
      reopens: 'Open again at {time}',
      // new (Dr. Fatima, PR #51): inside a longer window that ends after midnight
      openUntil: 'Open until {time}',
      // new (Dr. Fatima, PR #51): いのちの電話's monthly window, 08:00 on the 10th to 08:00 on the 11th
      openLongerOn10th: 'Open longer on the 10th of each month',
      language: 'In {language}',
      charges: 'Call charges apply',
      // new: only when the verified entry says the call is free
      free: 'Free to call',
    },
    trust: {
      heading: 'Talk to someone you trust',
      button: 'Message someone you trust',
      message: 'Can you call me when you have a moment?',
    },
    footer: 'To-the-100 is not a medical or emergency service.',
    fallback: {
      text: 'Call your local emergency number.',
      usually112: 'In many countries this is {number}.',
      directory: 'Find a helpline in your country',
      directoryNote: 'Opens findahelpline.com in your browser.',
    },
    noCalls: {
      text: "This device can't make calls. You can call from another phone.",
    },
    chat: {
      offline: 'Needs internet',
    },
    country: {
      change: 'Change country',
      // new: the country list after "Change country"
      title: 'Choose a country',
      other: 'Another country',
      name: {
        az: 'Azerbaijan',
        jp: 'Japan',
        us: 'United States',
        gb: 'United Kingdom',
        ie: 'Ireland',
        ca: 'Canada',
        au: 'Australia',
        in: 'India',
      },
    },
    // new: the language a service answers in, for "In {language}"
    languageName: {
      en: 'English',
      ja: 'Japanese',
    },
    // new: development builds only (need-help.md rule 6)
    debug: {
      notVerified: 'Helpline list not verified. Development build only.',
    },
  },
  onboarding: {
    // new: progress bar text and screen-reader value
    progress: 'Step {step} of {total}',
    // new: read by the screen reader, so it never says "3 slash 9" (Seima, batch 2)
    progressA11yLabel: 'Step {step} of {total}',
    // new: the encrypted database could not be opened or written
    storageError: {
      title: "Your answers can't be opened right now",
      body: 'They are still on this phone. Try again, or close the app and open it again.',
    },
    saveError: "Your last answer wasn't saved. Try again.",
    welcome: {
      title: 'Habits for a longer, healthier life',
      body: 'One score out of 100 for habits that research links to a longer, healthier life, and one small step each week.',
      signInLink: 'I already have an account',
    },
    why: {
      question: 'What do you want to stay healthy for?',
      grandchildren: 'See my grandchildren grow up',
      independent: 'Stay independent',
      travel: 'Travel',
      energy: 'More energy',
      family: 'Be there for my family',
      other: 'Something else',
      // new: text field that opens after "Something else" (voice input comes later)
      otherInputLabel: 'Your reason',
    },
    mainFocus: {
      title: 'What would you most like to improve?',
      energy: 'More energy',
      sleep: 'Better sleep',
      stress: 'Less stress',
      fitness: 'Fitness and strength',
      eating: 'Eating well',
      quitSmoking: 'Quit smoking',
      drinkLess: 'Drink less alcohol',
      notSure: 'Not sure yet',
    },
    consent: {
      title: 'Your health data belongs to you',
      pointUse: 'We use it only to build your score and suggestions.',
      pointAds: 'We never use it for ads, and we never sell it.',
      pointDelete: 'You can delete everything at any time.',
      // LEGAL: one key per market (inventory row 78). The wording is the same until counsel gives
      // the APPI (Japan), GDPR Art. 9 (EU) and Azerbaijani texts. Change the version in the app with the text.
      checkbox: {
        default: 'I agree that To-the-100 may process my health information to calculate my score.',
        eu: 'I agree that To-the-100 may process my health information to calculate my score.',
        jp: 'I agree that To-the-100 may process my health information to calculate my score.',
        az: 'I agree that To-the-100 may process my health information to calculate my score.',
      },
      // new, LEGAL: the layered "Read more" text (what data, where stored, how long, rights)
      details: {
        what: 'What we use: the answers you give in this app, and the health data you allow us to read.',
        where: 'Where it is kept: encrypted on this phone. Nothing leaves the phone until you sign in.',
        howLong: 'How long: until you delete it.',
        rights: 'Your choice: you can turn this off, export your data or delete it at any time in Me.',
      },
      connectAppleHealth: 'Connect Apple Health',
      connectHealthConnect: 'Connect to Health Connect',
      installHealthConnect: 'Install Health Connect to add your steps automatically',
      // new: wireframe O3b body line (Halimat's)
      installBody: "It's a free Google app. After installing, come back here and we'll connect it.",
      // new
      openPlayStore: 'Open Play Store',
      permissionDenied: 'No problem. You can add things yourself and connect later in Me.',
      noConsent: 'You can turn this on later in Me.',
      tickBoxError: 'Tick the box to connect Health.',
      // new: the consent decision could not be stored, so nothing was connected
      saveError: "We couldn't save your choice, so nothing was connected. Try again.",
      // new: Apple Health or Health Connect is not available on this phone
      unsupported: "This phone can't share health data with apps. You can add things yourself instead.",
    },
    profile: {
      title: 'Check your details',
      note: 'We use these to set fair targets for your age.',
      // new: field labels and values (wireframe O4)
      birthYear: 'Birth year',
      sex: 'Sex',
      sexFemale: 'Female',
      sexMale: 'Male',
      sexNotSay: 'Prefer not to say',
      sexNotSayHint: "We'll use averages to set your targets.",
      height: 'Height',
      heightValue: '{value} cm',
      weight: 'Weight',
      weightValue: '{value} kg',
      wheelchair: 'Do you use a wheelchair?',
      hideWeight: 'Hide my weight numbers',
    },
    tobacco: {
      title: 'Do you use tobacco or nicotine?',
      // new, HW: "Why we ask" text
      whyWeAskBody: 'Being smoke-free is one of the habits most strongly linked to a longer, healthier life. Your answer sets your Smoke-free area and stays private.',
      never: 'Never',
      usedTo: 'I used to',
      whenStopped: 'When did you stop?',
      stoppedUnder1: 'Less than 1 year ago',
      stopped1to5: '1 to 5 years ago',
      stopped5to15: '5 to 15 years ago',
      stoppedOver15: 'More than 15 years ago',
      whichOnes: 'What do you use?',
      cigarettes: 'Cigarettes',
      vape: 'Vape',
      hookah: 'Hookah',
      heated: 'Heated tobacco',
      cigarsPipe: 'Cigars or pipe',
      howMany: 'About how many a day?',
      quitOffer: 'Want to try a quit plan later? We can help.',
      quitOfferYes: 'Yes, later',
      quitOfferNo: 'No, thanks',
      smokeAtHome: 'Does anyone smoke inside your home?',
    },
    alcohol: {
      title: 'Do you drink alcohol?',
      // new, HW: "Why we ask" text
      whyWeAskBody: 'How much you drink is one of the habits linked to a longer, healthier life. Your answer sets your Alcohol area and stays private.',
      noOrRarely: 'No or rarely',
    },
    baseline: {
      title: '4 quick questions',
      vegDays: 'On how many days a week do you eat vegetables?',
      closePeople: 'If you needed help, how many people could you call?',
      strengthDays: 'On how many days a week do you do strength exercise?',
      bloodPressure: 'Do you know your blood pressure reading from the last 12 months?',
      roughly: 'Roughly',
      // new: answer ranges, so numbers and separators follow the language
      range: '{from}-{to}',
      rangeA11yLabel: '{from} to {to}',
      orMore: '{count}+',
      orMoreA11yLabel: '{count} or more',
    },
    checkIn: {
      // new: screen reader for a mood face ("Very low, 1 of 5")
      faceA11yLabel: '{mood}, {position} of {total}',
    },
    firstScore: {
      // new
      loading: 'Calculating your starting score…',
      label: 'Your starting score',
      outOf100: 'out of 100',
      areasLine: '{count} of {total} areas measured',
      expectation: "This is where you start. Over the next {days} days we'll build your baseline.",
      a11yLabel: 'Your starting score, {score} out of 100. {count} of {total} areas measured.',
      buildingLine: 'Building your score',
      // new: text inside the segmented ring
      buildingRing: '{count} of {total}',
      buildingHint:
        "Add {missing, plural, one {# more area} other {# more areas}} to see your number. Areas you haven't added don't lower your score.",
      buildingA11yLabel:
        'Score not shown yet. {count} of {total} areas measured. Add {missing, plural, one {# more area} other {# more areas}} to see your score.',
      knownTitle: 'What we know so far',
      knownLevel: '{area}: {level}',
      knownFromSteps: '{area}: based on your steps',
      firstStepTitle: 'Your first step this week',
      chooseLater: 'Choose later',
      // new: health-data consent was not given on screen 3, so no score is calculated
      noConsentBody: 'Your score needs your agreement to use your health information. You can turn this on later in Me.',
    },
    rhythm: {
      // new: screen 9a title (spec heading)
      title: 'Your rhythm',
      checkInTime: 'When would you like your daily check-in?',
      morning: 'Morning ({time})',
      evening: 'Evening ({time})',
      // new: stepper after "Choose a time"
      pickedTimeLabel: 'Check-in time',
      reviewDay: 'Which day for your weekly review?',
      lockApp: 'Lock the app with Face ID, fingerprint or PIN?',
      notificationsPrimer:
        'At most 1 gentle reminder a day. The text stays neutral, with nothing personal on your lock screen.',
    },
    save: {
      title: 'Save your score',
      // new: wireframe O9b body line (Halimat's)
      body: "So it's safe if you change or lose your phone.",
      apple: 'Continue with Apple',
      google: 'Continue with Google',
      email: 'Continue with email',
      storageNote: 'Your data is stored in the EU and encrypted.',
      // new: finishing onboarding could not be stored
      finishError: "We couldn't finish saving. Your answers are still on this phone. Try again.",
    },
    // new: "I already have an account" (sign-in is not built yet)
    signIn: {
      title: 'Sign in',
      body: 'Sign in to the account you already have.',
      unavailable: "Signing in isn't ready yet. Go back and tap Continue to start on this phone.",
    },
    // new (Gunduz): sign-in with a code sent by email (local development and the email option). Seima to add.
    emailSignIn: {
      emailLabel: 'Email address',
      sendCode: 'Send code',
      codeSent: 'We sent a code to {email}. Enter it here.',
      codeLabel: 'Code from the email',
      verify: 'Sign in',
      resend: 'Send a new code',
      invalidEmail: 'Check the email address and try again.',
      rateLimited: 'Too many tries. Wait a few minutes, then try again.',
      sendFailed: "We couldn't send the code. Check your connection and try again.",
      invalidCode: "That code didn't work. Check it, or send a new code.",
      verifyFailed: "We couldn't sign you in. Check your connection and try again.",
    },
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
