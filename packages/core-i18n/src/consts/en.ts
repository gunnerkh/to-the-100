// English is the source language. Every other locale must have exactly these keys.
export const en = {
  app: {
    name: '{app}',
  },
  tabs: {
    home: 'Home',
    progress: 'Progress',
    family: 'Family',
    me: 'Me',
    a11y: {
      // new: spoken tab label on iOS (VoiceOver adds "button" and "selected" itself)
      label: '{label}, tab, {position} of {count}',
      // RF-110, the Family tab dot (Halimat, other-screens "Family tab dot"): iOS gets the whole sentence, Android only
      // the word, because TalkBack adds "tab" and the position itself.
      labelNew: '{label}, new, tab, {position} of {count}',
      labelNewAndroid: '{label}, new',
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
    actionError: "That didn't go through. Check your internet connection, then try again.",
    loading: 'Loading…',
    // new
    close: 'Close',
    // F15 (other-screens "App lock"): the button on the one-time `appLock.turnedOffNotice` dialog
    ok: 'OK',
    // Shared by the check-in and the weekly review (moved from checkIn.*)
    done: 'Done',
    changesSaved: 'Changes saved.',
    clear: 'Clear',
    // RF-60: a setting that didn't save where "Your choice" doesn't fit (app lock, health-data off)
    saveError: "That wasn't saved. Try again.",
    // RF-250: a save refused because of the health agreement (Dr. Fatima, 1 Jan 2027). Never "Try again": it can't work here.
    notSaved: {
      healthOff: "That wasn't saved, because health information is off.",
      agreementNeeded: "That wasn't saved. Answer the health agreement first.",
      updateFirst: "That wasn't saved. Update the app first, then answer the health agreement.",
    },
    save: 'Save',
    // new: F7 number pad entry (health-numbers 4.3, 4.6); not in the inventory yet (Seima to add)
    next: 'Next',
    today: 'Today',
    yesterday: 'Yesterday',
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
    progress: '{answered} of {total} answered',
    progressA11yLabel: '{answered} of {total} questions answered',
    nothingAnswered: 'Answer any question to save it, or close to come back later.',
    saveError: "Your last answer wasn't saved. Try again.",
    loadError: "Your check-in can't be opened right now. Try again.",
    editHint: 'You can change these until tomorrow morning.',
    editHintMorning: 'You can change these until {time}.',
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
      // HW: every "1 drink" size is 10 g of pure alcohol (glossary G52). Signed by Dr. Fatima, 27 Dec 2026
      // (compliance/alcohol-questions-2026-12-27.md 4).
      helper: '1 drink is about a small beer (250\u00A0ml), a small glass of wine (100\u00A0ml) or a small shot of spirits (30\u00A0ml).',
      countLabel: 'Number of drinks',
      voiceA11yLabel: 'Say your drinks',
      fromLogs: 'From your logs: about {count, plural, one {# drink} other {# drinks}}',
      sizesLink: 'See drink sizes',
      oneDrinkTitle: '1 drink (about 10 g of alcohol)',
      // HW: 10 g each (glossary G52). One size per line, "|" between the drink and its amount: the app never shows the "|"
      // (alcohol-questions.md 5). Each language has its own drinks, so the lists have different lengths.
      oneDrinkExamples: 'Beer (5%) | 250\u00A0ml\nWine (12%) | 100\u00A0ml\nSpirits (40%), such as vodka or whisky | 30\u00A0ml',
      containersTitle: 'Common sizes',
      containerCounts: 'Can of beer (330\u00A0ml) | about 1.3 drinks\nLarge beer (500\u00A0ml) | about 2 drinks\nGlass of wine (150\u00A0ml) | about 1.4 drinks\nBottle of wine (750\u00A0ml) | about 7 drinks\nLarge shot of spirits (50\u00A0ml) | about 1.6 drinks',
      strongerDrinks: 'Stronger drinks count for more. A cocktail can be more than 1 drink.',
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
      // HW: only the oils the score counts (scoring spec 6.2), never all "healthy oils". Dr. Fatima, 2 Jan 2027.
      healthyOils: 'Olive, rapeseed (canola) or sesame oil',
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
      fromPhotos: 'From the meals you logged',
    },
    smokeFree: {
      question: 'Smoke-free today?',
      questionYesterday: 'Smoke-free yesterday?',
      slipped: 'I slipped',
      slippedReply: "That's okay. Every smoke-free day still counts.",
      // Vapers in quit mode (quit-plan.md 12.5, decision 59; reply HW signed by Dr. Fatima, 2 Dec 2026)
      questionVape: 'Vape-free today?',
      questionVapeYesterday: 'Vape-free yesterday?',
      slippedReplyVape: "That's okay. Every vape-free day still counts.",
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
      // Something new or out of the ordinary that day, not dangerous and not a long journey. Signed by Dr. Fatima, 2 Jan 2027.
      adventures: 'A small adventure',
    },
  },
  // Snap or say (docs/design/snap-confirm.md 0.3, Halimat; section 12 keys). New: Seima to confirm. `ai.*` are the
  // messageKey values the ai-extract function sends (apps/backend README).
  snap: {
    screen: {
      title: "Snap or say a meal",
      intro: "We'll pick out the foods. You check them.",
    },
    takePhoto: "Take a photo",
    sayIt: "Say it",
    chooseFoodsInstead: "Choose foods instead",
    chooseFoods: "Choose foods",
    gallery: "Choose a photo",
    close: "Close",
    checking: "One moment…",
    offline: {
      button: "Needs internet",
      line: "Photo and voice logging need internet. You can still choose the foods.",
      a11yLabel: "{label}. Needs internet. Unavailable.",
    },
    // AI reading can't be used on this phone yet (no AI-logging consent, signed out or no backend). New (Gunduz): Seima
    // and Halimat to confirm.
    unavailable: {
      line: "Photo and voice logging aren't ready on this phone yet. You can still choose the foods.",
    },
    cameraOff: {
      title: "The camera is off for {app}",
      body: "You can choose a photo from your gallery or choose the foods instead. To use the camera, turn it on in your phone's settings.",
      gallery: "Choose from gallery",
      openSettings: "Open settings",
      iosPath: "Settings → Apps → {appIcon} → Camera",
      androidPath: "Settings → Apps → {appIcon} → Permissions → Camera",
    },
    voice: {
      title: "Say it",
      prompt: "Tell us what you ate or drank",
      examples: "For example: “Lentil soup, bread and a salad” · “A banana, nuts and a glass of milk”",
      fieldLabel: "What you ate or drank",
      hint: "Tap the microphone on your keyboard and speak. Your phone turns it into text.",
      empty: "Say or type something first.",
    },
    reading: {
      photo: "Reading your meal…",
      voice: "Reading what you said…",
      slow: "Still reading. This can take a few more seconds.",
      cancel: "Cancel",
    },
    title: {
      meal: "Your meal",
      drink: "Your drink",
      voice: "What you told us",
    },
    aiTag: "AI",
    aiLabel: "AI read this. Check it looks right.",
    checkLine: "{count, plural, one {# item to check} other {# items to check}}",
    photoDeleted: "Photo deleted after reading.",
    photoA11yLabel: "Your photo",
    transcript: "“{text}”",
    section: {
      food: "Food",
      drinks: "Drinks",
      activity: "Activity",
      people: "Time with people",
    },
    item: {
      countsAs: "Counts as: {groups}",
      groupSeparator: " · ",
      noGroup: "Not in a food group",
      unsure: "Not sure · check this",
      unsureA11y: "Not sure, check this",
      change: "Change",
      changeA11yLabel: "Change {name}",
      remove: "Remove",
      removeA11yLabel: "Remove {name}",
      removed: "{name} removed",
      undo: "Undo",
      undoA11yLabel: "Undo: {name}",
      minutes: "{count, plural, one {# minute} other {# minutes}}",
      minutesUnknown: "Minutes not said",
    },
    drink: {
      times: "{kind} × {count}",
      size: "{ml}\u00A0ml",
      sizeEach: "{ml}\u00A0ml each",
      line: "{size} · about {count, plural, one {# drink} other {# drinks}}",
    },
    drinkKind: {
      water: "Water",
      tea: "Tea",
      coffee: "Coffee",
      milkOrAyran: "Milk or ayran",
      fruitJuice: "Juice",
      sugaryDrink: "Sugary drink",
      dietSoftDrink: "Diet soft drink",
      beer: "Beer",
      wine: "Wine",
      spirits: "Spirits",
      sake: "Sake",
      shochu: "Shochu",
      chuhaiOrHighball: "Chuhai or highball",
      otherAlcohol: "Something else",
    },
    activityKind: {
      walk: "Walk",
      cycling: "Cycling",
      housework: "Housework",
      gardening: "Gardening",
      swimming: "Swimming",
      strength: "Strength",
      other: "Other",
    },
    people: {
      family: "With family",
      friends: "With friends",
      call: "On a call",
    },
    add: {
      button: "Add an item",
      title: "Add an item",
      fieldLabel: "Type it",
      placeholder: "For example: dolma, salad, tea",
      suggestions: "Suggestions",
      countsAs: "Counts as",
      add: "Add",
      needsName: "Type a name first.",
    },
    edit: {
      title: "Change item",
      drinkTitle: "Change drink",
      name: "Name",
      countsAs: "Counts as",
      anyOfThese: "Any of these?",
      done: "Done",
      removeItem: "Remove this item",
      kind: "Kind",
      notAlcohol: "Not alcohol",
      size: "Size",
      otherSize: "Other size",
      otherSizeLabel: "Size in ml",
      strength: "Strength",
      strengthNotSure: "Not sure",
      howMany: "How many",
      total: "About {count, plural, one {# drink} other {# drinks}}",
      activity: "Activity",
      minutes: "Minutes",
      who: "Who",
      percent: "{value}%",
    },
    empty: "Nothing left to save. Add an item, or close to discard.",
    retake: "Retake photo",
    sayAgain: "Say it again",
    error: {
      dropped: "The connection dropped, so we couldn't read it. Nothing was saved.",
      voice: "Didn't catch that. Try again or type it.",
      typeIt: "Type it",
      notCounted: "This doesn't count toward today's AI logs.",
      saveFailed: "Couldn't save this. Try again.",
    },
    discard: {
      title: "Discard this log?",
      bodyPhoto: "Nothing from this photo will be saved.",
      bodyVoice: "Nothing from this will be saved.",
      yes: "Discard",
      no: "Keep checking",
    },
    saved: "Saved to today.",
    // Until activity and time with people can be stored (plan step 3c). `nothingToSave`: only water or foods in no group.
    leftOut: "We can't save activity or time with people yet, so we left that out.",
    nothingToSave: "We didn't find a food group here, so there was nothing to save. If that's not right, change or add an item.",
    notSaved: "What you just logged wasn't saved. You can log it again.",
    limit: {
      trial: "Plus is free for your first month.",
      seePlus: "See Plus",
    },
  },
  ai: {
    limit: {
      freeReached: "You've used today's {count} AI logs. You can still choose the foods yourself.",
      fairUseReached: "You've logged a lot today. Photo and voice logging is back tomorrow. You can still choose the foods.",
    },
    read: {
      couldNotRead: "Couldn't read this photo. Try again in better light, or choose the foods instead.",
      nothingFound: "We didn't find food or drinks in this photo.",
    },
  },
  // Home with a score (docs/design/home-and-pillars.md build spec, score display rules). Keys after doneMessage are new.
  home: {
    areasToAdd: {
      title: 'Areas to add · {count} left',
    },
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
      label: 'Your score',
      outOf100: 'out of 100',
      // Inside the segmented ring, under the big number: "5" then "of 11"
      ringTotal: 'of {total}',
      building: 'Building your score · add {missing, plural, one {# more area} other {# more areas}}',
      // `building` only while that many areas are left that count at once (score display rules). Otherwise Home says what
      // can add areas (EN signed by Dr. Fatima, 25 Dec 2026), and the other screens how many are measured.
      buildingHome: 'Building your score · your check-ins and weekly review can add areas',
      buildingMeasured: 'Building your score · {count} of {total} areas measured',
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
      // While a "yes" waits for a new answer or an app update (RF-156). Signed by Dr. Fatima, 23 Dec 2026.
      paused: 'Your score is paused · See why',
      areas: '{count} of {total} areas · How it works',
      howItWorks: 'How it works',
      loadingA11yLabel: 'Loading your score',
      a11y: {
        number: 'Your score: {score} out of 100.',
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
          'Your score is not shown yet. {count} of {total} areas measured. Add {missing, plural, one {# more area} other {# more areas}} to see your score.',
        // Home's card; `buildingHomeNone` with 0 areas: the same without the count sentence.
        buildingHome:
          'Your score is not shown yet. {count} of {total} areas measured. Your check-ins and weekly review can add areas.',
        buildingHomeNone: 'Your score is not shown yet. Your check-ins and weekly review can add areas.',
        buildingMeasured: 'Your score is not shown yet. {count} of {total} areas measured.',
        buildingMeasuredNone: 'Your score is not shown yet.',
        off: 'Your score is off. Turn it on',
        paused: 'Your score is paused. See why',
      },
    },
    review: {
      card: 'Your weekly review is ready · about 1 minute',
      a11yLabel: 'Your weekly review is ready, about 1 minute',
      // new (K1): once the review was opened, until it is saved
      finish: 'Finish your weekly review',
    },
    sleepLabel: 'Sleep',
    sleepValue: '{hours}\u00A0h {minutes}\u00A0min',
    sleepConfirm: 'Confirm in check-in',
    stepsLabel: 'Steps',
    // Both numbers are already formatted for the language ("6,240 / 8,000")
    stepsValue: '{steps} / {goal}',
    stepsNotInYet: 'Not in yet',
    stepsNoData: 'No step data',
    checkSettings: 'Check settings',
    rowA11yLabel: '{label}, {value}',
    // The badges (home-and-pillars.md, "Extras: badges and the setting"). Signed by Dr. Fatima, 2 Jan 2027.
    extras: {
      title: 'Extras in the last 7 days',
    },
    snapOrSay: 'Snap or say a meal',
    focus: {
      title: "This week's focus · {area}",
      titleNone: "This week's focus",
      // `target` is a plural so "1 of 1 day" reads correctly (Seima, 1 Dec 2026).
      days: '{done} of {target, plural, one {# day} other {# days}}',
      startsToday: '{done} of {target, plural, one {# day} other {# days}} · starts today',
      reached: '{done} of {target, plural, one {# day} other {# days}} · done for this week',
      // new (K5): a focus saved on review day starts the next day
      startsTomorrow: 'Starts tomorrow',
      pick: 'Pick one small step for this week.',
      choose: 'Choose a focus',
      change: 'Change focus',
      a11yLabel: "This week's focus, {area}. {progress}.",
    },
    // Home's Family card (F10, docs/design/family.md 12.1, 13.6). The card's heading is `tabs.family`.
    family: {
      update: '{name} · {items}',
      cheer: '{name} sent you a cheer: {cheer}',
      heart: '{name} sent you a heart',
      seeBuddies: 'See your buddies',
      opensA11yHint: 'Opens Family',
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
      notMeasuredA11yLabel: '{area}, not measured yet',
      // Activity for someone who uses a wheelchair, or hasn't answered that question (pillar-detail 4.5).
      notMeasuredNowA11yLabel: '{area}, not measured',
      savedA11yLabel: '{area}, saved, not measured right now',
      quitPlan: 'Quit plan',
      quitPlanA11yLabel: '{area}. Quit plan',
      // quit-plan.md 12.1. `day` is a selectordinal in every language so the Azerbaijani ending (1-ci, 3-cü, 6-cı,
      // 9-cu) can follow the number (glossary G53); English and Japanese only use `other`. Pass `day` as a number.
      quitPlanDay: 'Quit plan · day {day, selectordinal, other {#}}',
      quitPlanDayA11yLabel: '{area}. Quit plan, day {day, selectordinal, other {#}}',
    },
    // Development stub for screens Home links to that are not built yet
    notBuilt: {
      title: "This part isn't built yet",
      body: 'It comes in a later build.',
    },
  },
  // Weekly review (docs/design/weekly-review.md 1.0, Halimat; Dr. Fatima's F1-F8; Kataoka's K1-K7). Keys marked new
  // in the spec are not in the string inventory yet (Seima to add and confirm).
  weeklyReview: {
    closeA11yLabel: 'Close review',
    progressA11yLabel: '{done} of {total} screens done',
    loadError: "Your weekly review can't be opened right now. Try again.",
    saveError: "Your last answer wasn't saved. Try again.",
    step: {
      time: 'About {minutes, plural, one {# minute} other {# minutes}}',
      questions: "This week's questions · {current} of {total}",
      monthly: 'Monthly questions · {current} of {total}',
      quarterly: 'Every 3 months · {current} of {total}',
      last: 'Last step',
      // From 150% text the block name is dropped; the screen reader still reads the full line
      short: '{current} of {total}',
    },
    week: {
      title: 'Your week',
      firstWeek: "Your first week · here's your baseline",
      wentWell: 'What went well',
      quiet: "A quiet week. That's okay.",
      insightTeaser: 'See a personal insight here each week with Plus',
      smokeFreeDays: '{count, plural, one {# smoke-free day this week} other {# smoke-free days this week}}',
      // Vapers in quit mode (quit-plan.md 12.5): never "smoke-free days" for a vaper
      vapeFreeDays: '{count, plural, one {# vape-free day this week} other {# vape-free days this week}}',
      // {steps} is already formatted for the language ("8,000"). "or more": a day with exactly the goal counts
      // (weeklyReview.ts)
      stepsDays: '{steps} steps or more on {count} of 7 days',
      alcoholFreeDays: '{count, plural, one {# alcohol-free day this week} other {# alcohol-free days this week}}',
      vegetableDays: 'Vegetables on {count, plural, one {# day} other {# days}}',
      // "7 to 9 hours" differs from the daily sleep line on purpose (RF-75, weekly-review.md 4.1, Dr. Fatima's F-12(c)).
      // Don't align the two.
      sleepNights: '7 to 9 hours of sleep on {count, plural, one {# night} other {# nights}}',
      checkInDays: 'Check-ins on {count, plural, one {# day} other {# days}}',
    },
    typicalDay: {
      title: 'Your typical day',
      helper: "This helps us ask the right questions. It doesn't change your score.",
      sitting: 'Mostly sitting',
      onFeet: 'Mostly standing or walking',
      physical: 'Physically hard work',
      shift: 'Shift or night work',
      notWorking: 'Not working right now',
    },
    value: {
      days: '{count, plural, one {#\u00A0day} other {#\u00A0days}}',
      hours: '{count, plural, one {#\u00A0hour} other {#\u00A0hours}}',
      cigarettes: '{count, plural, one {#\u00A0cigarette} other {#\u00A0cigarettes}}',
    },
    sameAsLastWeek: 'Same as last week · {value}',
    typeValueHint: 'Type a number',
    stepperLabel: {
      socialDays: 'Days with a real conversation',
      strengthDays: 'Days with strength exercise',
      sittingHours: 'Hours sitting a day',
      tvHours: 'Hours of TV or videos a day',
      cigarettes: 'Cigarettes a day',
    },
    q: {
      conversationDays: 'On how many days this week did you have a real conversation with someone you care about?',
      inPersonOrPhone: 'Mostly in person, or by phone or video?',
      inPerson: 'In person',
      halfAndHalf: 'About half and half',
      byPhone: 'By phone or video',
      strengthDays: 'On how many days this week did you do strength exercise?',
      strengthHelper: 'For example weights, resistance bands, exercises like push-ups and squats, or heavy gardening such as digging.',
      sittingHours: 'On a typical day this week, how many hours did you sit, not counting work?',
      sittingHoursAll: 'On a typical day this week, how many hours did you sit?',
      sittingHelper: 'Include time at home, in the car and on transport.',
      screenHours: 'And how many hours a day of TV or videos?',
      cigarettes: 'About how many cigarettes a day this week?',
      quitOffer: 'Fewer cigarettes than last time. Would a quit plan help?',
      quitOfferZero: 'No cigarettes this week. Would a quit plan help you stay smoke-free?',
      quitOfferOpen: 'See the quit plan',
      missedDays: 'Fill in other days this week?',
    },
    otherDays: {
      helper: "Only if you remember. Days you leave empty don't lower your score.",
      add: 'Add',
      added: 'Added',
      rowAddA11yLabel: '{date}, add food and drinks',
      rowAddedA11yLabel: '{date}, added',
      foodQuestion: 'What did you eat that day?',
      limitQuestion: 'Any of these that day?',
      drinksTitle: 'Alcohol that day',
    },
    // LICENSED TEXT (WHO-5, WHO 2024 English original). Shown only where weeklyReview.who5Enabled is on for the
    // language; off everywhere until the licence is signed (licence-requests.md). Never shortened or reordered.
    who5: {
      instruction:
        'Please indicate for each of the five statements which is closest to how you have been feeling over the last two weeks.',
      timeFrame: 'Over the last two weeks',
      statement1: 'I have felt cheerful and in good spirits',
      statement2: 'I have felt calm and relaxed',
      statement3: 'I have felt active and vigorous',
      statement4: 'I woke up feeling fresh and rested',
      statement5: 'My daily life has been filled with things that interest me',
      answer5: 'All of the time',
      answer4: 'Most of the time',
      answer3: 'More than half of the time',
      answer2: 'Less than half of the time',
      answer1: 'Some of the time',
      answer0: 'At no time',
    },
    weight: {
      title: 'Your weight',
      unitKg: 'kg',
      unitLb: 'lb',
    },
    waist: {
      title: 'Your waist',
      unitCm: 'cm',
      unitIn: 'in',
    },
    quarterly: {
      intro: 'A few questions we ask every 3 months.',
      purposeHelper: 'How true is this for you?',
      purpose1: 'I have a clear sense of purpose in my life',
      purpose2: 'Most days I do things that feel meaningful to me',
      purposeAnswer1: 'Not really',
      purposeAnswer2: 'A little',
      purposeAnswer3: 'Mostly',
      purposeAnswer4: 'Completely',
      closePeople: 'How many people could you count on if you had a problem?',
      closePeople0: '0',
      closePeople1to2: '1 or 2',
      closePeople3to5: '3 to 5',
      closePeople6plus: '6 or more',
      groups: 'Are you part of a club, team, volunteer group, class or community that meets regularly?',
    },
    focus: {
      title: "Next week's focus",
      ideasFor: 'Ideas for {area}',
      keep: "Keep this week's focus",
      otherArea: 'Choose another area',
      save: 'Save my week',
      saveFocus: 'Save',
      changeTitle: "Change this week's focus",
      changeTitleNext: "Change next week's focus",
      changeHelper: 'Your new focus starts today. Days already counted stay counted.',
      changeHelperTomorrow: 'Your new focus starts tomorrow.',
      savedToast: { sat: 'Week saved. See you next Saturday.', sun: 'Week saved. See you next Sunday.', mon: 'Week saved. See you next Monday.' },
    },
    areaPicker: {
      title: 'Choose an area',
      helper: 'Only areas with data are listed. You can add more from Home.',
    },
    edit: {
      open: 'Change answers',
      hint: { sat: 'You can change these until Saturday.', sun: 'You can change these until Sunday.', mon: 'You can change these until Monday.' },
    },
    thisWeek: "This week's review",
    continue: 'Continue',
    moreBelow: 'More answers below',
    answerA11yLabel: '{label}, {position} of {count}',
    catchUp: {
      // {date} is already formatted ("29 November")
      tag: 'From your weekly review · week to {date}',
      conversationDays: 'On how many days last week did you have a real conversation with someone you care about?',
      strengthDays: 'On how many days last week did you do strength exercise?',
      sittingHours: 'Last week, on a typical day, how many hours did you sit, not counting work?',
      screenHours: 'And how many hours a day of TV or videos?',
      cigarettes: 'About how many cigarettes a day last week?',
    },
  },
  // Our three alcohol questions (2f, alcohol-questions.md). Signed for team builds by Dr. Fatima, 27 Dec 2026:
  // change compliance/alcohol-questions-2026-12-27.md first.
  alcoholQuestions: {
    intro: "These answers don't change your score. They help us leave out ideas that may not suit you. You can skip any question.",
    chooseHigher: "If you're between two answers, choose the higher one.",
    days: { title: 'In a usual week, on how many days do you drink alcohol?' },
    usual: { title: 'On a day with alcohol, about how much do you have?' },
    most: { title: 'In the last 4 weeks, what was the most you had in one day?' },
    answer: {
      lessThan1: 'Less than 1',
      none: 'No alcohol',
      upTo1: '1 drink or less',
      two: '2 drinks',
      three: '3 drinks',
      fourTo5: '4 or 5 drinks',
      sixPlus: '6 or more drinks',
    },
  },
  // Focus detail (docs/design/focus-detail.md 9). Signed off by Dr. Fatima, 4 Dec 2026 (rulings 5.2-5.4); `alcoholCaution`
  // is her signed safety note (compliance 6.4, advisor item D4; signed 12 Dec 2026, rulings 5.5). Never "missed", "streak",
  // "goal", "left", praise or "!".
  focusDetail: {
    doneToday: 'Done today',
    doneYesterday: 'Done yesterday',
    countedToday: 'Counted for today',
    countedTodaySteps: 'Counted for today from your steps',
    countedYesterday: 'Counted for yesterday',
    undo: 'Undo',
    undoTodayA11y: 'Undo today',
    undoYesterdayA11y: 'Undo yesterday',
    announceCounted: 'Counted. {progress}',
    announceUndone: 'Not counted. {progress}',
    howTap: 'On each day you do it, tap Done today.',
    howSteps: 'Counts by itself on days with {steps} steps or more. You can also tap Done today.',
    howOnce: "When you've done it, tap Done today.",
    until: 'Until {date}',
    daysCounted: 'Days counted: {days}',
    daySeparator: ', ',
    headerA11y: "This week's focus, {area}. {action}.",
    saveError: "Couldn't save that. Try again.",
    loadError: "Couldn't load your focus. Try again.",
    nextSavedToast: "Next week's focus: {action}",
    alcoholCaution: 'If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day.',
  },
  // Focus library (scoring spec 9: "a short list of starter actions in the content file"). Draft ideas until
  // core-content exists; Halimat and Dr. Fatima to review. Ids are stored in focus.action, never this text.
  focusIdea: {
    activity: {
      walkAfterDinner: 'A 10-minute walk after dinner',
      steps: '7,000 steps or more in a day',
      walkAfterLunch: 'Walk 20 minutes after lunch',
      moveEveryHour: 'Get up and move for a few minutes every hour',
    },
    food: {
      vegetablesTwice: 'Vegetables at two meals a day',
      fruitSnack: 'Fruit instead of a sweet snack',
      waterNotSugary: 'Water or tea instead of a sugary drink',
    },
    fitness: {
      strengthTwice: 'Strength exercise on 2 days',
      chairStands: '10 sit-to-stands from a chair each morning',
      gardening: 'Heavy gardening or digging on 2 days',
    },
    sleep: {
      sameBedtime: 'Go to bed at about the same time each night',
      screensOff: 'No screens for 30 minutes before bed',
      morningLight: '10 minutes outside in the morning',
    },
    familyFriends: {
      callSomeone: 'Call someone you care about',
      meetSomeone: 'Meet a friend or relative in person',
      trySomething: 'Try a club, class or group',
    },
    alcohol: {
      oneMoreFreeDay: 'An alcohol-free day',
      smallerGlass: 'Choose a smaller glass',
      waterBetween: 'A glass of water between drinks',
    },
    body: {
      halfPlateVegetables: 'Fill half your plate with vegetables',
      eatSlowly: 'Eat slowly, away from screens',
      walkAfterMeal: 'A short walk after your main meal',
    },
    mood: {
      quietMinutes: 'Five quiet minutes for yourself each day',
      outdoors: 'Some time outdoors every day',
      goodThing: 'Write down one good thing each evening',
    },
    purpose: {
      enjoyTime: 'Time for something you enjoy',
      helpSomeone: 'Do something kind for someone',
      lookForward: 'Plan one thing to look forward to',
    },
    healthNumbers: {
      bloodPressure: 'Check your blood pressure once this week',
      bookCheck: 'Book a check with your doctor or nurse',
      writeDown: 'Write down your latest test results',
    },
    smokeFree: {
      cravingPlan: 'Plan what to do when a craving comes',
      // F8, Dr. Fatima 1 Dec 2026 (pillar-detail 11): a one-off idea, offered only when someone smokes at home
      smokeFreeHome: 'Talk with the people you live with about smoking outside',
    },
  },
  // Areas to add (home-and-pillars, A1-A9). Signed by Dr. Fatima, 26 Dec 2026.
  areasToAdd: {
    title: 'Areas to add',
    line: {
      healthNumbers: 'Blood pressure, blood sugar or cholesterol, if you have a recent reading.',
      healthNumbersNoSugar: 'Blood pressure or cholesterol, if you have a recent reading.',
    },
    fillingIn: 'Filling in over time',
    empty: 'Nothing to add right now.',
    needValue: 'Choose a number of days first.',
  },
  // One height, weight or waist, wherever it is typed (Dr. Fatima's step 1 rulings, 3.1).
  valueCheck: {
    title: 'Is this right?',
    body: 'You entered {value}.',
    bodyHidden: "You chose to hide weight numbers, so the number isn't shown. If you're not sure, enter it again.",
    confirm: 'Yes, save it',
    change: 'Change it',
    weightRefused: "This doesn't look like a weight in {unit}. Check the number and the unit.",
    heightRefused: "This doesn't look like a height in {unit}. Check the number and the unit.",
    waistRefused: "This doesn't look like a waist measurement in {unit}. Check the number and the unit.",
    yearRefused: 'Check the year.',
  },
  ageCheck: {
    title: 'Are you 18 or older?',
    adultsOnly: '{app} is for people aged 18 and over.',
  },
  profile: {
    needValue: 'Enter a number first.',
    title: 'Profile',
    rowEmptyA11y: '{label}, not added yet',
    // The card of details found in the health app (docs/design/profile.md 10; batch 41).
    fromHealth: {
      title: 'Save in your profile?',
      optional: "You don't have to answer.",
      replaces: 'In your profile now: {value}. Saving replaces it.',
      dontSave: "Don't save",
      notSaved: 'Not saved',
      buttonA11y: '{action}: {item}, {value}',
      wheelchairNo: "Activity isn't counted until this is saved in your profile.",
    },
    wheelchair: {
      row: 'Wheelchair',
    },
    hideWeightHelper: "Your weight and waist still count in your score. The numbers just aren't shown.",
    weights: {
      add: 'Add weight',
      fromSetup: 'From setup',
      deleteA11y: 'Delete {value}, {date}',
      deleteHiddenA11y: 'Delete weight from {date}',
      deleteSetupA11y: 'Delete {value}, from setup',
      deleteSetupHiddenA11y: 'Delete weight from setup',
      deleteTitle: 'Delete this weight?',
      deleteBody: 'Your score will be worked out again without it.',
      // Step 2 (2i), signed: never the health app's name (rulings of 27 Dec 2026, section 5).
      fromHealthApp: 'This weight comes from another health app. If you delete it there, it may stay here. You can delete it here too.',
      deleteBodyHealthApp:
        "This deletes the weight in this app, on all your phones. It isn't deleted from the health app it came from. The app won't copy a weight from that day again, but you can type one. Your score will be worked out again without the deleted weight.",
      keep: 'Keep it',
      delete: 'Delete',
      deleted: 'Weight deleted.',
      deleteError: "Couldn't delete it. Try again.",
    },
    waists: {
      add: 'Add waist measurement',
      deleteHiddenA11y: 'Delete waist measurement from {date}',
      deleteTitle: 'Delete this waist measurement?',
      deleted: 'Waist measurement deleted.',
    },
    tobacco: {
      row: 'Tobacco or nicotine',
      planRunning: "Your quit plan is running. Changes here don't stop it.",
      quitting: 'What are you quitting?',
      newDate: "If you've started using something new since your quit date, you can choose a new date in your quit plan.",
      needAnswer: 'Choose an answer for each question first.',
    },
  },
  // Area detail (docs/design/pillar-detail.md; string inventory 7a). On screen "pillar" is always "area".
  pillar: {
    detail: {
      nextStepTitle: 'Your next step',
      // new: G27 as a level line and a gap line (pillar-detail 4.2, 6.2)
      notAddedYet: 'Not added yet',
      addNow: 'Add now',
      addHelper: "Areas you haven't added don't lower your score.",
      levelBuilding: 'Building · {progress}',
      progress:
        '{unit, select, days {{have} of {need} days} nights {{have} of {need} nights} taps {{have} of {need} mood check-ins} weeks {{have} of {need} weeks} other {{have} of {need}}}',
      // `unit` only so Japanese can add its counter (inventory 382)
      buildingLine: '{progress} so far. {area} joins your score at {unit, select, other {{need}}}.',
      buildingDoneToday: 'Nothing more to do today.',
      buildingAuto: 'This fills in by itself from your phone or watch.',
      buildingWeekly: 'Your weekly review asks about this every week.',
      gapExpired: 'Last added {monthYear}. You can add a new one.',
      // Under the tobacco line of Smoke-free (RF-285).
      changeAnswer: 'Change answer',
      changeAnswerA11y: 'Change answer: {part}',
      savedNotMeasured: 'Saved, not measured right now',
      notMeasured: 'Not measured',
      seeFocus: 'See your focus',
      allPoints: "You have all {points} points from the parts measured now.",
      nothingToChange: 'Nothing to change here right now.',
      scoreOffTitle: 'Your score is off',
      scoreOffBody: 'Turn it on to see your level, points and next step for this area.',
      scoreOffTurnOn: 'Turn it on',
      // While a "yes" waits for a new answer or an app update (RF-156). Signed by Dr. Fatima, 23 Dec 2026.
      scorePausedTitle: 'Your score is paused',
      scorePausedBody: "You'll see your level, points and next step for this area when your score is on again.",
      scorePausedSeeWhy: 'See why',
      whatCounts: 'What counts',
      addPart: 'Add',
      addPartA11y: 'Add {part}',
      gapWeeklyReview: 'Asked in your weekly review',
      gapCheckIn: 'Asked in your daily check-in',
      gapDevice: 'Comes from your phone or watch',
      gapHelper: "Parts you haven't added don't lower this area.",
      yourData: 'Your data',
      todaySoFar: 'Today so far',
      nothingA11y: 'nothing recorded',
      // new: one Your data row for the screen reader (pillar-detail 16.1, item 6)
      dataRowA11y: '{date}, {value}.',
      pointsTitle: 'Points',
      points: '{points} of {max} points',
      pointsCounted: "Counted from the parts measured now. Parts not measured don't lower this area.",
      partPoints: '{part}: {points} of {max}',
      weight: '{area} is worth up to {weight} of the 100 points in your score.',
      notCounted: "Not counted yet. Areas you haven't added don't lower your score.",
      source: 'From {sources}',
      whyMatters: 'Why this matters',
      headerA11y: '{area}. {level}.',
      makeFocusA11y: 'Make it my focus: {action}',
      focusSavedToast: "This week's focus: {action}",
      loadingA11y: 'Loading {area}',
      error: "Couldn't load this area. Try again.",
    },
    source: {
      appleHealth: 'Apple Health',
      healthConnect: 'Health Connect',
      checkIns: 'your check-ins',
      weeklyReview: 'your weekly review',
      answers: 'your answers',
      readings: 'readings you added',
    },
    changeFocus: {
      title: "Change this week's focus?",
      body: 'Your new focus starts today. Days already counted for {currentAction} stay counted.',
      confirm: 'Change focus',
      keep: 'Keep current focus',
    },
    why: {
      title: 'Why {area} matters',
      sourcesTitle: 'Sources',
    },
    activity: {
      add: 'Steps come from your phone or watch. None have arrived yet.',
      data: 'Steps, last 7 days',
      why: "Moving more during the day, including walking, is linked to a longer, healthier life. The gain is biggest for the first few thousand steps, then levels off, so you don't need extreme amounts.",
      steps: { name: 'Steps', status: '{steps} steps a day on average' },
      activeMinutes: {
        name: 'Active minutes',
        help: 'Brisk walking or more. Harder exercise counts double.',
        status: '{minutes, plural, one {# active minute} other {# active minutes}} in the last 7 days',
      },
      sitting: { name: 'Sitting outside work', status: 'About {hours} hours a day' },
      tv: { name: 'TV and videos', status: 'About {hours} hours a day' },
      // Steps count only after "No" to `onboarding.profile.wheelchair` (scoring spec 6.1). Signed by Dr. Fatima, 31 Dec 2026.
      // Never "soon" or a date, and nothing about why someone uses a wheelchair.
      whyGeneral: 'Moving more during the day is linked to a longer, healthier life.',
      addQuestion: 'Answer one question about using a wheelchair.',
      wheelchair: {
        notMeasured: "The app can't measure Activity yet for people who use a wheelchair. It isn't counted as 0. Any 6 other areas are enough for a score.",
        line: "Activity isn't counted until this question is answered. Your answer tells the app if it can measure Activity for you.",
        change: 'Change answer',
        changeA11y: 'Change answer: Do you use a wheelchair?',
      },
    },
    food: {
      add: "Answer the food question in today's check-in.",
      buildingLater: 'The food question comes back at {time}.',
      stillCounts: 'Your last food answers still count, up to and including {date}. Food updates after 3 days of answers within a week.',
      data: 'Food, last 7 days',
      dataRow: '{good, plural, one {# good group} other {# good groups}} · {limit, plural, one {# limit food} other {# limit foods}}',
      why: 'Eating more vegetables, fruit, whole grains, beans, nuts and fish, and fewer processed and very salty foods, is linked to a longer, healthier life. We count food groups, not calories or portions.',
      goodGroups: {
        name: 'Good food groups',
        help: 'Vegetables, fruit, whole grains, beans and soy, nuts and seeds, fish, and olive, rapeseed (canola) or sesame oil',
        status: '{avg} a day on average, {days, plural, one {# day} other {# days}} logged',
      },
      limitFoods: {
        name: 'Limit foods',
        help: 'Processed meat, sugary drinks, fried or fast food, sweets and pastries, very salty foods',
        status: '{avg} a day on average, {days, plural, one {# day} other {# days}} logged',
      },
    },
    alcohol: {
      add: "Answer the drinks question in today's check-in.",
      buildingLater: 'The drinks question comes back at {time}.',
      addQuestion: 'Answer one question about alcohol.',
      updatesItself: 'This area updates by itself 7 days after your last check-in with drinks.',
      data: 'Alcohol, last 7 days',
      dataRow: '{count, plural, one {# drink} other {# drinks}}',
      why: 'Less alcohol is linked to a longer, healthier life. No alcohol gets full points.',
      pattern: {
        name: 'Drinks in the last 7 days',
        status: '{drinks, plural, one {# drink} other {# drinks}}, {days, plural, one {# day} other {# days}} answered',
        nonDrinker: "You told us you don't drink",
      },
    },
    sleep: {
      add: "Confirm last night's sleep in today's check-in.",
      data: 'Sleep, last 7 nights',
      why: 'Sleeping about 7 to 8 hours, at regular times, is linked to a longer, healthier life.',
      duration: { name: 'Sleep length', status: '{duration} a night on average, last 7 nights' },
      regularity: {
        name: 'Regular times',
        help: 'Going to sleep and waking at about the same times',
        status: 'Your sleep times usually vary by about {minutes} minutes',
        gap: 'Counted when you confirm your sleep in the morning check-in',
      },
      rested: {
        name: 'Feeling rested',
        help: 'The optional faces on the sleep card',
        status: '{count, plural, one {# answer} other {# answers}} in the last 7 days',
        gap: 'Optional. Tap how rested you feel on the sleep card.',
      },
    },
    mood: {
      add: "Tap how you feel in today's check-in.",
      why: 'Feeling well most days, and having ways to look after yourself, is linked to a longer, healthier life. The app never labels your mood.',
      trend: { name: 'Mood check-ins', status: '{count, plural, one {# check-in} other {# check-ins}} in the last 30 days' },
      who5: { name: 'Wellbeing questions', help: '5 short statements, once a month in your weekly review' },
      practice: {
        name: 'Your practice',
        help: 'Mindful minutes, yoga, time outdoors or another practice you choose',
        status: '{days} days a week on average, last 4 weeks',
      },
    },
    fitness: {
      add: 'Tell us on how many days you did strength exercise this week.',
      countsFromReview: 'Your answer counts from your review day. This area is measured once you have 2 weekly answers.',
      why: 'Good fitness and regular strength exercise are linked to a longer, healthier life, at every age.',
      cardio: {
        name: 'Cardio fitness',
        help: 'Measured by some watches (VO2 max)',
        gap: "Needs a watch that measures it. Not having one doesn't lower your score.",
      },
      strength: { name: 'Strength days', status: '{avg} days a week on average, last 4 weeks' },
    },
    familyFriends: {
      add: 'Answer one question about people you can count on.',
      why: 'Regular contact with people you care about is linked to a longer, healthier life.',
      socialDays: { name: 'Days with a real conversation', status: '{avg} days a week on average, last 4 weeks' },
      closePeople: { name: 'People you can count on', status: 'Your answer: {band}' },
      groups: { name: 'A group that meets regularly', status: 'Your answer: {answer}' },
    },
    body: {
      add: 'Add your weight. It takes a few seconds.',
      addWithHeight: 'Add your height and weight.',
      addHeight: 'Add your height.',
      why: 'Your waist and weight compared with your height are linked to long-term health. The ranges are wider from age 65.',
      pointsHidden: 'Points are hidden because you chose to hide weight numbers.',
      // Weight and waist (RF-296). `statusWith`: a date alone for a weight from the health app, or "From setup".
      bmi: { name: 'Weight and height', status: '{value} · added {date}', statusWith: '{value} · {detail}', statusHidden: 'Added {date}' },
      waistToHeight: { name: 'Waist', help: 'Measured around your middle, level with your belly button' },
    },
    purpose: {
      add: 'Answer 2 short questions. About 30 seconds.',
      why: 'Having a sense of purpose is linked to a longer, healthier life. The research is still early, so this area has 3 points.',
      purpose: { name: 'Purpose questions', help: '2 short statements, every 3 months' },
    },
    smokeFree: {
      add: 'Answer one question about tobacco. About 10 seconds.',
      startQuit: 'Start a quit plan',
      quitBody: "When you're ready, a quit plan helps one day at a time.",
      vapeQuit: "A quit plan works for vaping too, when you're ready.",
      // Dr. Fatima, 1 Jan 2027 (RF-285): points rise in steps at 1, 5 and 15 years, and the answer counts for 13 months
      risesEachYear: 'Points go up at 1, 5 and 15 years after quitting. The app asks about this again about once a year.',
      // Dr. Fatima, 1 Dec 2026 (version-scheme-and-lawyer-pack 2): points rise in steps, not every year.
      // Decision 54 change approved by Dr. Fatima (F10): points start the day after the quit date.
      pointsFromQuit: 'Points start the day after your quit date and rise over the years after.',
      // Decision 54 (Halimat, pillar-detail 11). Changed 2 Dec 2026 (HW signed, Dr. Fatima, vape quit-plan ruling 6,
      // item 6): "tomorrow" was wrong between 00:00 and 04:00. `{time}` is the check-in day start from config
      // (`checkIn.dayStartsAt`), formatted with Intl hour and minute. Key names keep "Tomorrow" so code doesn't churn.
      // `pointsStartTomorrow` replaces `pointsFromQuit` on day 1.
      quitDayOne: 'Day 1 of your quit plan. Your Smoke-free points start on day 2, from {time}.',
      pointsStartTomorrow: 'Points start on day 2 of your quit plan, from {time}.',
      // Quit plan (quit-plan.md 12.1, Halimat, 2 Dec 2026; HW lines signed by Dr. Fatima, 2 Dec 2026)
      openQuit: 'Open your quit plan',
      quitDate: 'Your quit date is {date}.',
      quitDay: 'Day {day, selectordinal, other {#}} of your quit plan.',
      // Smokers, day 2 and on, 3 or more slip days in 7. Ships only with `scoreInfo.smokeFreeQuit` sentence 3 (K5)
      pointsPaused: 'Points are paused for now. They come back by themselves after a few smoke-free days.',
      // Vapers (decision 59). The "go up" lines ship with the engine change (quit-plan 11.3)
      pointsPausedVape:
        'Your Smoke-free points are back where they started for now. They go up again by themselves after a few vape-free days.',
      quitDayOneVape: 'Day 1 of your quit plan. Your Smoke-free points go up on day 2, from {time}.',
      pointsFromQuitVape: 'Your Smoke-free points stay as they are until your quit date. From the next day, they go up.',
      pointsUpTomorrowVape: 'Your Smoke-free points go up on day 2 of your quit plan, from {time}.',
      // Dr. Fatima, 14 Dec 2026 (RF-84): signed text; vapes named here too
      why: 'Not smoking is one of the habits most strongly linked to a longer, healthier life. Vapes count here too. After quitting, the points go up at 1, 5 and 15 years.',
      tobaccoStatus: {
        name: 'Tobacco and nicotine',
        status: {
          never: 'Never used tobacco or nicotine',
          quit: 'Quit {years, plural, one {# year} other {# years}} ago',
          quitUnderYear: 'Quit less than a year ago',
          vape: 'Vapes only, no tobacco',
          current: 'Currently smoking',
        },
      },
      home: {
        noOne: 'Your answer: no one smokes inside your home',
        someone: 'Your answer: someone smokes inside your home',
      },
    },
    healthNumbers: {
      why: "Knowing your blood pressure, blood sugar and cholesterol helps you and your doctor look after your health. The app never judges the numbers: you tell us if they're in the range your doctor gave you.",
      // `nameInSentence` for blood pressure is new: `healthNumbers.check.blocked` needs it ({number}). Not in ruling 8 or
      // design 11; confirmed by Dr. Fatima 14 Dec 2026 (the same words as `name`, lower case).
      bloodPressure: { name: 'Blood pressure', nameInSentence: 'blood pressure' },
      bloodSugar: { name: 'Blood sugar', nameInSentence: 'blood sugar' },
      cholesterol: { name: 'Cholesterol', nameInSentence: 'cholesterol' },
      measured: 'Measured {date}',
      targetLine: 'In the target range your doctor gave you: {answer}',
      // Step 2 of the number pad entry (health-numbers 4.8). Inventory 268's fixed English, as ruling 8 quotes it.
      targetRange: 'Is it in the target range your doctor gave you?',
      askDoctor: 'Ask your doctor what your target is.',
      addReading: 'Add a reading',
      addReadingA11y: 'Add a reading, {number}',
      addFirst: 'Add a blood pressure reading. A pharmacy reading takes 2 minutes.',
      savedNotCounted: "Your reading is saved. It doesn't count in your score right now.",
      // The link under the readings (2c).
      seeAll: 'See all readings',
      addFromTest: "Add your {number} from a recent test.",
    },
  },
  // How your score works (pillar-detail 14; string inventory 252-258 and 7a.9)
  scoreInfo: {
    title: 'How your score works',
    measuredCount: '{count} of 11 areas measured.',
    measuredBuilding: '{count} of 11 areas measured. Add {missing} more to see your score.',
    whatItIsTitle: 'What the score is',
    intro: "Your score adds up 11 habit areas linked to a longer, healthier life. Each area's points are based on published research.",
    whatItIsntTitle: "What it isn't",
    // Dr. Fatima's wording (F2, 1 Dec 2026)
    whatItIsnt:
      "It's a habits score, not a medical test. It doesn't diagnose anything or predict how long you'll live. Talk to your doctor if you have questions about your health.",
    addsUpTitle: 'How it adds up',
    addsUpLine: 'Points for each area, out of 100:',
    groupPoints: '{group} · {points}\u00A0points',
    extras: 'Extras, like water or sunscreen, earn badges only. They never add or take away points.',
    missingTitle: "Areas you haven't added",
    measured: "Areas you haven't added don't lower your score. It's based only on the areas you've added.",
    minimum: 'You need at least 6 to see a number.',
    levelsTitle: 'Levels',
    levelsLine: 'On Home, each area shows a word instead of points:',
    level: {
      gettingStarted: "Getting started · under 45% of the area's points",
      good: 'Good · 45% to 79%',
      great: 'Great · 80% or more',
      notAdded: '— · not added yet',
    },
    evidenceTitle: 'How strong the research is',
    evidenceIntro: 'Each area shows how much research links it to a longer, healthier life. It describes the studies, not you.',
    evidence: {
      label: 'Research: {level}',
      strong: 'Strong',
      // F1: "Moderate", never "Good", and always after "Research:"
      moderate: 'Moderate',
      early: 'Early',
    },
    // pillar-detail 14.2 names these `scoreInfo.evidence.<level>.meaning`; a key can't be a string and a branch
    evidenceMeaning: {
      strong: 'Many large studies over many years point the same way.',
      moderate: 'Large studies point the same way, with some open questions.',
      early: 'Fewer studies so far, so the area has fewer points.',
    },
    updatesTitle: 'When your score changes',
    updates:
      "Your score is calculated on your phone when you open the app and after you add something. Your first 7 days build your baseline. After that, it's compared with your last weekly review day.",
    whatChanged: 'What changed this week',
    methodLink: 'Full method and sources',
    version: 'Method version {version}',
    footer: 'A habits score, not a medical test.',
    areaRow: 'Up to {weight}\u00A0points · Research: {level}',
    areaRowA11y: '{area}. Up to {weight} points. Research: {level}.',
    fitnessComingSoon: 'Functional test (2 points): coming soon',
    // K5 condition, Halimat's final copy with Dr. Fatima's wording (1 Dec 2026); decision 54 change approved by
    // Dr. Fatima (F10): 0 up to and including the quit date, points from the next day. Sentence 3 added 2 Dec 2026
    // (HW pre-approved, vape quit-plan ruling 6, item 1a): the condition for `pillar.smokeFree.pointsPaused`.
    // Smokers only ("people who smoke"): a vaper's 3-of-7 case goes back to 3, never 0.
    smokeFreeQuit:
      'For people who smoke, this area counts 0 points until the day after their quit date. From then it gives part of the points, with more after 1, 5 and 15 years. If smoking is reported on 3 or more of the last 7 days, it counts 0 again until that changes.',
    // What changed this week (pillar-detail 14.4): an area counted at the last weekly score and not counted now. Never
    // "dropped", "lost" or "expired".
    change: {
      // EN signed by Dr. Fatima, 19 Dec 2026 (#424; name last so plural names read right). Shown only for an area with no score, never for one at 0 points.
      paused: "Not counted in your score right now: {area}. This area counts again once there's recent data for it.",
      // Signed by Dr. Fatima, 27 Dec 2026, for Health numbers: a recent reading with "No" or "Not sure" doesn't count. Also
      // Activity after "Yes" to the wheelchair question (31 Dec 2026).
      pausedHealthNumbers: 'Not counted in your score right now: {area}.',
      // Activity while the wheelchair question has no answer, with a link to it. Signed by Dr. Fatima, 31 Dec 2026.
      pausedActivityQuestion: "Not counted in your score right now: Activity. There's one question about it.",
      answerQuestion: 'Answer the question',
    },
  },
  // Quit plan (docs/design/quit-plan.md 12.2-12.4, Halimat, 2 Dec 2026). `product` is `vape` (vape is the only
  // product) or `smoke` (any tobacco, including heated tobacco). HW lines signed by Dr. Fatima, 2 Dec 2026.
  // `{date}` is passed already formatted (weekday, day, long month).
  quitPlan: {
    title: 'Your quit plan',
    startsOn: 'Starts {date}',
    dayHero: 'Day {day, selectordinal, other {#}}',
    quitDateLine: 'Quit date: {date}',
    freeDays:
      '{product, select, vape {{count, plural, one {# vape-free day so far} other {# vape-free days so far}}} other {{count, plural, one {# smoke-free day so far} other {# smoke-free days so far}}}}',
    freeDaysHelper: 'Counted from your daily check-in.',
    howTitle: 'How your plan works',
    how: {
      checkIn:
        '{product, select, vape {From your quit date, your daily check-in asks “Vape-free today?”} other {From your quit date, your daily check-in asks “Smoke-free today?”}}',
      everyDay: 'Your check-in asks every day. Answering takes a few seconds.',
      slips:
        '{product, select, vape {If you slip, tap “I slipped”. Your plan carries on, and every vape-free day still counts.} other {If you slip, tap “I slipped”. Your plan carries on, and every smoke-free day still counts.}}',
    },
    // HW signed for smokers and vapers, all markets (Q5)
    support: 'For help with quitting, including nicotine replacement, talk to a pharmacist or your doctor.',
    changeDate: 'Change quit date',
    stopLink: 'Stop the quit plan',
    setup: {
      title: '{product, select, vape {When do you want to stop vaping?} other {When do you want to stop smoking?}}',
      helper: 'Pick a day that feels right. You can change it later.',
      today: 'Today',
      tomorrow: 'Tomorrow',
      anotherDay: 'Another day',
      anotherDayHelper: 'Up to 2 weeks from today',
      datesA11y: '{count, plural, one {# date below} other {# dates below}}',
      chooseFirst: 'Choose a day first.',
      confirm: 'Set my quit date',
      savedToast: 'Your quit plan is set.',
      saveError: "Couldn't save your quit date. Try again.",
    },
    change: {
      title: 'Change your quit date',
      current: 'Your quit date now: {date}',
      restartNote:
        "{product, select, vape {Your day count starts again from the new date. The vape-free days you've had stay in your check-ins.} other {Your day count starts again from the new date. The smoke-free days you've had stay in your check-ins.}}",
      // HW signed
      pointsRestart:
        '{product, select, vape {Your Smoke-free points go back to where they started until the day after your new quit date.} other {Smoke-free points start again the day after your new quit date.}}',
      confirm: 'Save new date',
      savedToast: 'Quit date changed.',
    },
    stop: {
      title: 'Stop your quit plan?',
      body: '{product, select, vape {Your quit date is removed and the daily Vape-free question stops. You can start a new plan any time.} other {Your quit date is removed and the daily Smoke-free question stops. You can start a new plan any time.}}',
      confirm: 'Stop the plan',
      keep: 'Keep my plan',
      // HW signed (Q3); the vaper branch asks about vaping and smoking (ruling 2.3)
      question: '{product, select, vape {Are you vape-free and smoke-free now?} other {Are you smoke-free now?}}',
      yes: 'Yes, keep my quit date',
      yesHelper: 'The daily question stops. Your quit date stays {date}.',
      no: 'No, not right now',
      noHelper: 'Your quit date is removed. You can start a new plan any time.',
      toast: 'Quit plan stopped.',
      keptToast: 'Your quit date is kept.',
    },
  },
  // Progress (home-and-pillars, Progress tab; string inventory 270-275). `moved.newArea` is also a line of How your
  // score works, What changed this week (pillar-detail 14.4), and of the weekly review's step 1.
  progress: {
    history: {
      // Progress, the score of the last 8 weeks (docs/design/home-and-pillars.md, Progress tab). EN signed by Dr. Fatima,
      // 2 Jan 2027, for team builds. Nothing here says higher, lower or worse.
      title: 'Score history',
      range: 'Last 8 weeks, out of 100',
      notYet: 'Your score history starts when two weeks have a score.',
      // Screen reader: the card is one stop. First and latest are the first and last weeks with a score.
      a11y: 'Score history, out of 100. First, {firstDate}: {first}. Latest, {lastDate}: {last}. Every week is in the list below.',
    },
    past: {
      // Progress, the list of past weeks. EN signed by Dr. Fatima, 25 Dec 2026.
      title: "Past weeks",
      // Screen reader only, right after the week's dates. Never when the scores couldn't be loaded.
      noScore: "No score for that week",
      loadError: "Couldn't load your past weeks.",
    },
    week: {
      // Progress, an opened past week (docs/design/home-and-pillars.md, Progress tab). EN signed by Dr. Fatima, 2 Jan
      // 2027, for team builds. Never says that a review was missed, or compares with another week.
      noScoreWhy: 'A week can only get a score if you open the app on your review day and at least 6 areas are measured.',
      focus: 'Focus · {area}',
      notMeasured: "— means not measured. It isn't counted as 0.",
      // Screen reader only, instead of `notMeasured`.
      notMeasuredA11y: "Areas that weren't measured aren't counted as 0.",
    },
    moved: {
      // EN signed by Dr. Fatima, 19 Dec 2026 (#425): Why your score moved (docs/design/why-score-moved.md 10). Changes
      // only, never today's shares (K1); "higher" and "lower", never a sign. `{date}` comes already formatted (`Intl`).
      title: 'Why your score moved',
      // `\u00A0` before `{score}` (and in `{date}` on `then`, why-score-moved.md 7): a no-break space so the score never
      // sits alone on a line at 200% text. Layout only, not a wording change: Dr. Fatima's sign-off above still holds.
      now: 'Your score now:\u00A0{score}',
      then: 'On your review day, {date}:\u00A0{score}',
      // `{trend}` is the Home screen reader trend line (`home.score.a11y.trend*`).
      summaryA11y: 'Your score now, {now}. On your review day, {date}, {then}. {trend}',
      biggestTitle: 'Areas that moved',
      higher: '{area} · {count} higher',
      lower: '{area} · {count} lower',
      higherA11y: '{area}, {count, plural, one {# point} other {# points}} higher.',
      lowerA11y: '{area}, {count, plural, one {# point} other {# points}} lower.',
      pointsNote: 'Score points out of 100, compared with your review day.',
      small: 'No one area moved by a whole point. Small changes added up.',
      notYet: "After your first review day, you'll see here what moved your score.",
      noNumber: "When your score shows a number, you'll see here what moved it.",
      // EN signed by Dr. Fatima, 19 Dec 2026 (#424; name last so plural names read right): one line for an area counting for the first time and again after a pause.
      newArea: 'Now counted in your score: {area}.',
    },
  },
  // Need help? (docs/design/need-help.md 0.4, section 7.1: EN approved by Dr. Fatima). Keys marked new are not in 7.1.
  help: {
    link: 'Need help?',
    title: "You don't have to go through this alone",
    // new (need-help.md 4.3, 7.1): the automatic sheet only. EN approved by Dr. Fatima 29 Nov
    auto: {
      line: "If things feel very hard right now, you can talk to someone. Your log will be here when you're ready.",
      back: 'Back to my log',
      // new (need-help.md 4.3.1; RF-07): the same sheet over onboarding "Something else", an answer rather than a log.
      // EN signed by Dr. Fatima 6 Dec 2026 (review-sprint rulings section 1).
      lineAnswer: "If things feel very hard right now, you can talk to someone. Your answer will be here when you're ready.",
      backAnswer: 'Back to my answer',
    },
    emergency: {
      text: "If you're in danger now, call {number}.",
      button: 'Call {number}',
      police: 'Call {number} (police)',
      // RF-55 follow-up (18 Dec): the plain label above the police number on a phone that can't call. Signed by Dr. Fatima 18 Dec.
      policeLabel: 'Police: {number}',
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
      // Dr. Fatima, 22 Dec 2026. iPhone, Need help inside a cover: Messages could not open.
      messagesNotOpened: "Messages didn't open. Try calling someone you trust, or use another messaging app.",
    },
    footer: '{app} is not a medical or emergency service.',
    fallback: {
      text: 'Call your local emergency number.',
      usually112: 'In many countries this is {number}.',
      directory: 'Find a helpline in your country',
      directoryNote: 'Opens findahelpline.com in your browser.',
    },
    noCalls: {
      text: "This device can't make calls. You can call from another phone.",
      // new (RF-55): replaces "Call" on a phone that can't call (need-help.md 6, 7.1)
      copy: 'Copy number',
      // new (RF-55, Dr. Fatima): under the tapped "Copy number" after a successful copy; no full stop
      copied: 'Number copied',
    },
    chat: {
      offline: 'Needs internet',
    },
    country: {
      change: 'Change country',
      // new: the country list after "Change country"
      title: 'Choose a country',
      other: 'Another country',
      // new (need-help.md 3.1 and 11.1; founder, 3 Dec): back to automatic, forgets the saved country. {country} is
      // the phone region's name; `useRegionUnknown` when the region is not known (no empty brackets). Option labels:
      // no full stop. Seima confirmed 3 Dec.
      useRegion: "Use my phone's region ({country})",
      useRegionUnknown: "Use my phone's region",
      // new (founder, 3 Dec): above the 3.1 fallback while "Another country" is the saved choice. Halimat's final
      // English, approved by Dr. Fatima (need-help.md 7.1): says what was chosen and what shows, no error tone.
      otherShowing: 'You chose another country, so this page shows general help.',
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
    // The encrypted database could not be opened or written, also inside the open app. Dr. Fatima, 31 Dec 2026 (MOB-006):
    // never "your answers" or "still on this phone", because the app can't know.
    storageError: {
      title: "What is saved on this phone can't be opened right now",
      body: "Try again, or close the app and open it again. If that doesn't help, check that your phone has free space. Keep the app installed: deleting it can remove information that isn't saved anywhere else.",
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
      // RF-210 (Dr. Fatima, 26 Dec 2026), under the text box.
      otherInputHelper: 'Saved only on this phone.',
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
        default: 'I agree that {app} may process my health information to calculate my score.',
        eu: 'I agree that {app} may process my health information to calculate my score.',
        jp: 'I agree that {app} may process my health information to calculate my score.',
        az: 'I agree that {app} may process my health information to calculate my score.',
      },
      // new, LEGAL: the layered "Read more" text (what data, where stored, how long, rights)
      details: {
        what: 'What we use: the answers you give in this app, and the health data you allow us to read.',
        where: 'Where it is kept: encrypted on this phone. Nothing leaves the phone until you sign in, except crash reports if you turn them on.',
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
      // RF-102: signed by Dr. Fatima 13 Dec 2026 (docs/design/onboarding.md, RF-102; string inventory row 83)
      noConsent: "No problem. We won't read your health app or calculate a score. Check-ins you add stay on this phone only. You can change this any time in Me.",
      tickBoxError: 'Tick the box to connect Health.',
      // new, RF-102: screen 3 secondary button, main state only (signed by Dr. Fatima 13 Dec 2026, inventory row 83a).
      // Also the health agreement screen's "no" (RF-130; Dr. Fatima, 23 Dec 2026). `common.notNow` stays everywhere else.
      notNow: 'Continue without agreeing',
      // new: the consent decision could not be stored, so nothing was connected
      saveError: "We couldn't save your choice, so nothing was connected. Try again.",
      // new: Apple Health or Health Connect is not available on this phone
      unsupported: "This phone can't share health data with apps. You can add things yourself instead.",
    },
    profile: {
      title: 'Check your details',
      note: 'We use these to set fair targets for your age.',
      // RF-248: instead of `note` without a health agreement (Dr. Fatima, 31 Dec 2026, signed for team builds)
      noteWithoutAgreement: 'You can skip these. They help us set fair targets if you turn on health information later.',
      // new: field labels and values (wireframe O4)
      birthYear: 'Birth year',
      sex: 'Sex',
      sexFemale: 'Female',
      sexMale: 'Male',
      sexNotSay: 'Prefer not to say',
      sexNotSayHint: "We'll use averages to set your targets.",
      height: 'Height',
      heightValue: '{value}\u00A0cm',
      weight: 'Weight',
      weightValue: '{value}\u00A0kg',
      wheelchair: 'Do you use a wheelchair?',
      hideWeight: 'Hide my weight numbers',
    },
    tobacco: {
      title: 'Do you use tobacco or nicotine?',
      // HW: "Why we ask" text, decision 35 (Dr. Fatima's wording)
      whyWeAskBody: 'Not using tobacco or nicotine is one of the habits linked to a longer, healthier life. Your answer sets your Smoke-free area and is never shared with your buddies or family.',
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
      // HW: "Why we ask" text, decision 35 (Dr. Fatima's wording)
      whyWeAskBody: 'Drinking little or no alcohol is one of the habits linked to a longer, healthier life. Your answer sets your Alcohol area and is never shared with your buddies or family.',
      noOrRarely: 'No or rarely',
    },
    baseline: {
      title: '2 quick questions',
      // HW: Dr. Fatima's F4 wording, the same as weekly review `quarterly.closePeople` (RF-12)
      closePeople: 'How many people could you count on if you had a problem?',
      strengthDays: 'On how many days a week do you do strength exercise?',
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
      buildingHint:
        "Add {missing, plural, one {# more area} other {# more areas}} to see your number. Areas you haven't added don't lower your score.",
      buildingA11yLabel:
        'Score not shown yet. {count} of {total} areas measured. Add {missing, plural, one {# more area} other {# more areas}} to see your score.',
      knownTitle: 'What we know so far',
      knownLevel: '{area}: {level}',
      knownFromSteps: '{area}: based on your steps',
      firstStepTitle: 'Your first step this week',
      chooseLater: 'Choose later',
      // Screen 8 without the health-data consent (team decision T8, onboarding.md screen 8; RF-34).
      noConsentTitle: 'Turn on health information to see your score',
      noConsentBody: 'Your score needs your OK to use your health information. You can give it now, or later in Me.',
      turnOnHealth: 'Turn on health information',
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
      // RF-10, T-RS7: Dr. Fatima's approved line. On review day two reminders can come, so no number is promised.
      notificationsPrimer:
        'Only the reminders you choose. The text stays neutral, with nothing personal on your lock screen.',
    },
    save: {
      title: 'Save your score',
      // Dr. Fatima, 26 Dec 2026 (RF-210 ruling 5): the old text promised that nothing is lost with the phone.
      body:
        "Sign in to keep your score and many of your answers in your account. They come back when you sign in on a new phone. Some answers stay only on this phone.",
      // Health information off: nothing goes to the account, so there is no score to save there (RF-210 ruling 5).
      healthOff: {
        title: 'Create your account',
        body: 'Health information is off, so your answers stay only on this phone, even after you sign in.',
      },
      apple: 'Continue with Apple',
      google: 'Continue with Google',
      email: 'Continue with email',
      // Every market except Azerbaijan (RF-09, T-RS8). Chosen by market, not by app language: consts/onboarding.ts.
      storageNote: 'Your data is stored in the EU and encrypted.',
      // RF-09: the Azerbaijan market (ruling 2.2, signed by Dr. Fatima). No place named until counsel answers (decision 30).
      storageNoteAz: 'Your data is encrypted.',
      // new: finishing onboarding could not be stored
      finishError: "We couldn't finish saving. Your answers are still on this phone. Try again.",
      // A build without a server: no sign-in, and the information is only on this phone.
      // EN signed by Dr. Fatima, 25 Dec 2026.
      phoneOnly: {
        title: 'Your information is on this phone',
        body: "Signing in isn't ready yet. We don't have a copy of your information.",
        noRecovery: "If you delete the app or lose this phone, we can't get it back for you.",
      },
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
      asleep: '{date}: {hours}\u00A0h {minutes}\u00A0min asleep',
      inBed: '{date}: {hours}\u00A0h {minutes}\u00A0min in bed',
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
      title: '{app} health data check',
      noDailyValues: 'Per-day values are not included.',
    },
  },
  // Family tab (F10, docs/design/family.md 13.2-13.5). English signed by Dr. Fatima, 22 Dec 2026; any change goes back to
  // her. Left out until counsel answers: `name.theirsHelper`, all of `shareConsent`, and `healthConsent.sharing`,
  // `healthConsent.changed` and `healthConsent.whatsNew` below. `newTag`, `cheer.received` and `cheer.receivedHeart` are
  // Halimat's (RF-110).
  family: {
    intro: 'Health habits stick better with someone you know.',
    signInToInvite: 'Sign in to invite a buddy',
    inviteButton: 'Invite a buddy',
    gotInvite: 'Got an invite? Open the link again on this phone.',
    limit: "You can have up to 5 buddies, including invites you're waiting on.",
    cancel: 'Cancel',
    newTag: 'New',
    state: {
      updatesWhenOnline: "Updates show when you're online.",
      signInForUpdates: 'Sign in to see updates.',
      loadError: "Couldn't load your buddies.",
      updateError: "Couldn't load updates.",
    },
    buddy: {
      score: 'Score {score}',
      scoreA11yLabel: "{name}'s score, {score} out of 100",
      checkedIn: 'Checked in today',
      focusDays: '{count, plural, one {# focus day} other {# focus days}} this week',
      acceptedInvite: 'Accepted your invite',
      more: 'More',
      moreA11yLabel: 'More for {name}',
      // Also the button on an expired invite.
      remove: 'Remove',
      block: 'Block',
    },
    name: {
      yours: 'Your name',
      yoursHelper: 'Your buddies see this name. A first name or nickname is fine.',
      theirs: 'Their name',
      errorEmpty: 'Add a name first.',
      errorLong: 'Use up to 40 characters.',
      errorCharacters: "Names can't include / or @.",
      shown: 'Your buddies see you as {name}',
      change: 'Change your name',
      save: 'Save',
      remove: 'Remove my name',
    },
    invite: {
      linkNote: 'The link works for one person, for 7 days.',
      // Always shown, the same for everyone (family.md 3.5). Goes when Family is open everywhere.
      countryNote: "Buddies aren't available in every country, so the link may not work for everyone.",
      share: 'Share link',
      // Leaves the app, through the phone's share sheet: no health word.
      shareMessage: 'Join me on {app}, and we can support each other: {link}',
      createError: "Couldn't make the invite. Check your internet connection.",
      pending: 'Waiting for {name}',
      shareAgain: 'Share link again',
      cancel: 'Cancel invite',
      expired: 'Your invite to {name} has expired',
      again: 'Invite again',
      againA11yLabel: 'Invite {name} again',
      removeA11yLabel: 'Remove the invite to {name}',
      signInFirst: 'Sign in to see your invite.',
      received: '{name} invited you to be health buddies',
      nothingShared: 'If you accept, {name} sees your name. Nothing else is shared unless you turn it on.',
      accept: 'Accept',
      decline: 'No, thanks',
      declineNote: "If you say no, {name} isn't told.",
      // One text for every reason; never hint which.
      unavailable: "This invite can't be used any more. Ask for a new one.",
      own: 'This is your own invite. Send it to someone you know.',
      already: 'You and {name} are already buddies.',
      full: 'You can have up to 5 buddies. Remove a buddy or cancel an invite to accept.',
      openErrorOffline: "Couldn't open the invite. Check your internet connection.",
      openError: "Couldn't open the invite. Try again in a moment.",
    },
    share: {
      title: 'What I share',
      titleFor: 'What I share with {name}',
      score: 'Score',
      checkInDone: 'Check-in done',
      focusProgress: 'Focus progress',
      row: '{name} · {items}',
      // Goes in `{items}`.
      nothing: 'Nothing yet',
      // Between items.
      separator: ', ',
      rowA11yLabel: '{name}. You share: {items}',
      rowNothingA11yLabel: '{name}. You share nothing yet',
      neverShared:
        'Buddies never see your answers about smoking, vaping, drinking, mood, weight or health numbers. Your score is partly worked out from them, but buddies see only the number.',
      focusNote:
        "Focus progress shows only a number of days, never what your focus is. It isn't shared while your focus is Smoke-free, Alcohol, Mood, Body or Health numbers.",
      healthOff:
        'Sharing is off because your health information is off. To share again, turn it on, then choose what each buddy sees.',
      agreementPaused: 'Sharing is paused until you answer the updated health agreement.',
      readAgreement: 'Read the agreement',
      updatePaused: 'Sharing is paused until you update the app.',
      updateToShare: 'Update the app to share this.',
      offPending: "{name} may still see this until you're online.",
      offPendingSignIn: '{name} may still see this until you sign in.',
      endPending: "{name} may still see what you shared until you're online.",
      endPendingSignIn: '{name} may still see what you shared until you sign in.',
      healthOffPending: "Your buddies may still see what you shared until you're online.",
      healthOffPendingSignIn: 'Your buddies may still see what you shared until you sign in.',
      // After a country change (family.md 7.4). Link: `readAgreement`.
      countryChanged:
        'Sharing is off because you changed your country. To share again, first agree to the health agreement. Then choose what each buddy sees.',
    },
    // Family isn't open in this country (family.md 3.5, 13.7). `closed.bodyWithBuddies`, `closed.answerFirst`,
    // `closed.shareWith` and `invite.closed` wait for counsel.
    closed: {
      body: "Buddies aren't available in your country. Everything else in the app works as usual.",
      updateFirst: 'Update the app to use Family.',
      notEverywhere: "Buddies aren't available in every country.",
    },
    cheer: {
      button: 'Cheer',
      title: 'Cheer {name}',
      wellDone: 'Well done',
      keepGoing: 'Keep going',
      thinkingOfYou: 'Thinking of you',
      heart: 'Send a heart',
      sent: 'Cheer sent',
      waiting: "Will be sent when you're online",
      waitingSignIn: 'Will be sent when you sign in',
      error: "Your cheer wasn't sent.",
      // `{cheer}` is one of the three preset texts above.
      received: 'Sent you a cheer: {cheer}',
      receivedHeart: 'Sent you a heart',
    },
    remove: {
      title: 'Remove {name}?',
      body: "You and {name} will stop being buddies, and sharing stops both ways. {name} doesn't get a message.",
    },
    block: {
      title: 'Block {name}?',
      body: "You and {name} will stop being buddies, and sharing stops both ways. Invites between you won't work until you unblock. {name} doesn't get a message.",
    },
    blocked: {
      title: 'Blocked',
      note: "Unblocking doesn't bring a buddy back. You can invite each other again.",
      noName: 'Someone you blocked',
      unblock: 'Unblock',
      unblockA11yLabel: 'Unblock {name}',
      unblockNoNameA11yLabel: 'Unblock someone you blocked',
    },
  },
  // The health-data consent screen's own button and tick-box line (MF-14), split from `aiConsent` with the same
  // text, so either screen can change without the other. AZ and JA are the `aiConsent` translations.
  healthConsent: {
    tickBoxError: 'Tick the box to continue.',
    agree: 'Agree and continue',
    // The app is too old for the updated agreement (family.md 12.3; Dr. Fatima, 22 Dec 2026). `{store}` is this phone's
    // store (`deleteAccount.storeApple`, `storeGoogle`), never translated.
    updateApp: {
      title: 'Update the app to keep using your score',
      body: "The health agreement has changed, and this version of the app can't show the new one. Until you update, your score is paused. What you've already saved is kept.",
      open: 'Open {store}',
    },
    // The other reasons to ask again (RF-156). For counsel. All after the first clause is word for word `countryChanged`.
    changed: "This agreement has changed, so we're asking you again. Until you agree, your score is paused.",
    // After a country change (RF-130). For counsel. The words in quotes are the button, `onboarding.consent.notNow`.
    countryChanged:
      "You changed your country, so we're asking you again. Until you agree, your score is paused.",
    countryDeclineNote:
      "“Continue without agreeing” turns off your health information, and AI reading if it's on. To answer later, close this screen.",
  },
  // AI reading consent (docs/design/snap-confirm.md section 15, Dr. Fatima, 30 Nov 2026): English final pending
  // counsel (LEGAL on every line). Each paragraph's bold lead words are their own `lead` key. The {AI_…} and
  // {…_LINE…} placeholders wait for the vendor choice and counsel; until then the app shows the raw tokens
  // (apps/mobile/src/consts/aiConsent.ts). New, not in the inventory yet: `saveError`, `more.title` (Sulaman's
  // English; Seima to confirm).
  // RF-05 (consent text 0.2): `intro`, `what.body`, `kept.body`, `statement`, `statementCheckbox`, `more.sent.body` and
  // `more.howLong.body` are Dr. Fatima's signed English word for word (review-sprint rulings 2.1, #224). No audio is
  // recorded or sent (#210), and no lab report file is kept (decision 67). `title` stays.
  aiConsent: {
    title: 'Photo and voice logging uses AI',
    intro: 'To read your meal photos and lab reports, and the text of what you say or type, we send them to an AI service.',
    who: {
      lead: 'Who reads it:',
      body: '{AI_VENDOR_NAME}, an AI company that works for us. It reads them in {AI_REGION}.',
    },
    what: {
      lead: 'What it reads:',
      body: 'only what you send, to pick out foods, drinks, activities or the numbers on a lab report. It never judges your mood and never receives a recording of your voice.',
    },
    kept: {
      lead: "What's kept:",
      body: 'the photo, file or text is deleted straight after reading. Neither we nor {AI_VENDOR_NAME} keep it, and it is never used to train AI. We save only what you check and confirm.',
    },
    lab: {
      lead: 'Lab reports:',
      body: 'the AI sees the whole page, which may show your name. You can cover it before you take the photo. Only the numbers you confirm are saved.',
    },
    choice: {
      lead: 'Your choice:',
      body: 'you can always choose foods or type numbers yourself instead. You can turn this off at any time in Me → Privacy and data.',
    },
    readMore: 'Read more',
    // Consent ruling 2 and 4: names health information (UK ICO); directly above the button (RF-169).
    statement:
      'By tapping “Agree and continue”, I agree that {app} sends my meal photos, text I say or type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above.',
    // The Azerbaijan checkbox variant: the agreement line as the box's label (consent ruling 2).
    statementCheckbox:
      'I agree that {app} sends my meal photos, text I say or type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above.',
    tickBoxError: 'Tick the box to continue.',
    agree: 'Agree and continue',
    decline: {
      lab: 'Type the numbers instead',
    },
    changed: "We've changed how AI reading works. Please read this and agree again to keep using it.",
    // RF-172 (Dr. Fatima, 2 Jan 2027): for team builds; counsel still has to answer.
    countryChanged:
      "You changed your country, so we're asking you again. Until you agree, AI reading is off.",
    // RF-60: not legal text (not in snap-confirm 15.2's table); "Please" dropped. Only for the AI consent choice.
    saveError: "Your choice wasn't saved. Try again.",
    // "Read more" page; the same text goes into the privacy policy's AI section.
    more: {
      title: 'How AI reading works',
      why: {
        lead: 'Why we use AI:',
        body: 'so you can log a meal, a drink or a lab report in a few seconds. AI reading is optional; every log can also be made by tapping or typing.',
      },
      sent: {
        lead: 'What is sent:',
        body: 'the photo or file, or the text you say or type for reading, and the app language. Not your name, email, score or Apple Health or Health Connect data. A lab report photo shows whatever is printed on it.',
      },
      whoWhere: {
        lead: 'Who and where:',
        body: '{AI_VENDOR_NAME}, {AI_VENDOR_ADDRESS}. It processes your request in {AI_REGION} under a contract (a data processing agreement) that allows no other use. {TRANSFER_LINE_IF_NEEDED}',
      },
      howLong: {
        lead: 'How long:',
        body: "the photo, file or text is deleted from our servers and by {AI_VENDOR_NAME} straight after reading, usually within a minute. Only the items you confirm are saved to your account. A lab report photo or file is used only to read its numbers, then deleted. The app doesn't keep a copy on your phone or in your account. We keep a count of AI logs (date, kind, your plan and whether it worked, never the content) for 35 days, for the daily limits and support questions.",
      },
      rights: {
        lead: 'Your rights:',
        body: "you can turn this off at any time in Me → Privacy and data. Turning it off stops new reads straight away; it doesn't undo reads already made. The logs you confirmed stay until you delete them or your account.",
      },
      legal: {
        lead: 'Legal basis:',
        body: 'your explicit consent. {MARKET_LEGAL_LINE}',
      },
    },
  },
  // Me → Privacy and data (snap-confirm 15.4). New, not in the inventory yet: `title`, `on`, `off`, `loadError`
  // (Sulaman's English; Seima to confirm). LEGAL: `aiReadingHelper` and `aiOff.*`.
  // F15 app lock screen and notices (Halimat, other-screens "App lock" under Me, 1 Dec 2026).
  appLock: {
    title: '{app} is locked',
    unlock: 'Unlock',
    stillLocked: 'Still locked. Tap Unlock to try again.',
    needsScreenLock: 'To use app lock, first set up a screen lock on your phone.',
    turnedOffNotice:
      'App lock is off because this phone has no screen lock now. You can turn it on again in Me after you set one up.',
  },
  me: {
    // RF-154 (permissions 7.1): the step that connects Apple Health or Health Connect after setup.
    // Signed by Dr. Fatima, 23 Dec 2026.
    connectHealth: {
      title: 'Bring in your steps and sleep',
      body: 'The app reads your steps and sleep from {healthApp} for your score and suggestions. It never changes anything there.',
      next: 'Next, your phone may ask what you want to share.',
      connected:
        'Steps and sleep will show on Home once {healthApp} shares them. If nothing shows up, open {healthApp} and check that {appIcon} is allowed.',
    },
    privacy: {
      title: 'Privacy and data',
      aiReading: 'AI reading of photos and text',
      aiReadingHelper: 'Meal photos, lab reports and the text of what you say or type are read by {AI_VENDOR_NAME}.',
      on: 'On',
      off: 'Off',
      loadError: "This setting couldn't be loaded.",
      // F10: under the "What I share" row (`family.share.title`; family.md 12.4).
      shareHelper: 'Choose what each buddy sees.',
      // RF-130, "Your country" (Halimat, other-screens; signed by Dr. Fatima, 22 Dec 2026). Ships before F10. The dialog
      // (`confirmTitle`, `confirmBody`) and `healthConsent.countryChanged` and `countryDeclineNote` wait for counsel;
      // `confirmBodyWithBuddies` and `confirmBodyFamily` come with F10. `ww` has the same words as `help.country.other`.
      country: {
        row: 'Your country',
        body: "This decides which health agreement you see. At first it comes from your phone's region setting, never from your location. Need help has its own country setting.",
        eu: 'European Union, Norway, Iceland, Liechtenstein or Switzerland',
        uk: 'United Kingdom',
        us: 'United States',
        jp: 'Japan',
        az: 'Azerbaijan',
        ww: 'Another country',
        change: 'Change country',
        readAgreement: 'Read the agreement',
        cancel: 'Cancel',
        confirmTitle: 'Change your country?',
        confirmBody:
          "The health agreement can be different there, so we'll ask you again. Until you agree, your score is paused.",
        // RF-172 (Dr. Fatima, 2 Jan 2027): for team builds; counsel still has to answer. Only while AI reading is on.
        confirmAiReading:
          "AI reading will turn off too. We'll ask you again the next time you use it.",
      },
      // RF-130: the health row while an agreement is unanswered, in place of On or Off, and the line under it.
      paused: 'Paused',
      healthPaused: 'Your score is paused until you answer the health agreement.',
      // This app is too old for the agreement (RF-130; signed by Dr. Fatima, 23 Dec 2026).
      healthPausedUpdate: 'Your score is paused. Update the app first, then answer the health agreement.',
      // RF-170: under the AI reading row while a kept "yes" waits for the health agreement (Dr. Fatima, 23 Dec 2026).
      aiReadingPaused: 'AI reading is paused too. If you agree to the health agreement, it turns on again.',
      // This app is too old for the agreement: the newer one may ask about AI reading again (Dr. Fatima, 2 Jan 2027).
      aiReadingPausedUpdate: 'AI reading is paused too.',
      // F15 app lock row. The spec's `me.privacy.appLock` (row) is `me.privacy.appLock.row` here: one key can't be
      // both a string and the parent of `.helper`. "1 minute" follows `appLockGraceSeconds` (decision 52).
      appLock: {
        row: 'App lock',
        helper: "Asks for your phone's screen lock when you open the app, or come back after 1 minute away.",
      },
      // RF-196 (Dr. Fatima, final, 25 Dec 2026; LEGAL: counsel confirms the internet address sentence). Every field we send is
      // named here, so a new field changes this text first (architecture 11.2).
      crashReports: {
        row: 'Crash reports',
        title: 'Send crash reports?',
        body: "If the app crashes, or can't load or save something, it sends the time, the app version, iPhone or Android, system version, type of error and where in our code it happened. Never your answers or health information. Our crash report service in the EU sees your internet address during sending but doesn't store it. Reports are deleted after 30 days. You can turn this off in Me.",
      },
      // F15 Export my data (PD4; Halimat, other-screens "Export my data", 2 Dec 2026; HW and LEGAL on `notProtected`,
      // signed off by Dr. Fatima, #144). `linkWords` must appear exactly once, word for word, in both `exportLine` values.
      export: {
        row: 'Export my data',
        helper: 'One file with the information the app keeps about you.',
        notProtected: 'When you share or save the file, the app no longer protects it. Anyone who has the file can read it.',
        preparing: 'Preparing your file…',
        failed: "Your file couldn't be prepared. Nothing was changed.",
        authReason: "Confirm it's you to export your data.",
        linkWords: 'export your data',
        // In the exported file itself, not on a screen (RF-224). Signed by Dr. Fatima, 1 Jan 2027. `sleep_sync` stays as it is.
        sleepSyncNote:
          "sleep_sync: whether your account has this night's sleep times. 0 = nothing to send, 1 = a change is waiting to be sent, 2 = your account may not have these times yet.",
      },
      // Consent ruling 3 (Halimat's final English, docs/design/other-screens.md "Consent ruling copy").
      healthData: 'Health information for your score',
      healthDataHelper: 'Used only to build your score and suggestions.',
      healthOff: {
        title: 'Turn off use of your health information?',
        body: "Your score, area levels and weekly review will turn off. What you've already saved stays. You can turn this back on in Me.",
        // From F15 (decision 51; docs/design/other-screens.md "Health-off and deleting health information"; inventory
        // row 586). Replaces `body` once both delete rows ship. {healthApp} = Apple Health / Health Connect, never translated.
        bodyWithDelete:
          "Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me.",
        // F10 (Dr. Fatima, 22 Dec 2026): when the app knows there are no buddies, so for everyone until Family is on
        // (`isFamilyOn`, RF-299). `bodyWithDelete` above isn't shown before that, and changes with F10 (other-screens,
        // health-off 1). The new text in EN, AZ and JA waits in docs/localisation/native-review-batch-17.md, section 4.
        bodyWithDeleteNoBuddies:
          "Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me.",
        // Its own paragraph, only while AI reading is on.
        aiLine: 'AI reading of photos and text will turn off too.',
        confirm: 'Turn off',
        cancel: 'Keep on',
        // RF-226 (architecture 5.3.13): a dialog on Home, with `common.ok`, when two answers differ and the app can't tell which
        // came last.
        answersDiffer:
          "We have different answers from you about using your health information. To be safe, we've turned this off. What you've already saved stays, but isn't used for your score or suggestions. You can delete it, or turn this back on, in Me.",
      },
      aiOff: {
        title: 'Turn off AI reading?',
        body: "Photos, lab reports and the text of what you say or type won't be sent for reading. What you've already saved stays. You can still choose foods and type numbers.",
        confirm: 'Turn off',
        cancel: 'Keep on',
      },
      // F15 (Halimat's English, docs/design/other-screens.md "Delete my health information"; Dr. Fatima checked it,
      // 1 Dec 2026). `exportLine` shows once Export my data is wired.
      deleteHealth: {
        row: 'Delete my health information',
        rowHelper: 'Your account and settings stay.',
        title: 'Delete your health information?',
        intro: 'This deletes your health information from this phone. Your account stays, so you can keep using the app.',
        // RF-08: signed in, the delete also erases the server copy and other signed-in phones follow it (E4). Dr.
        // Fatima's wording on #233, 6 Dec 2026. Like the account-delete `…SignedIn` keys, not for anyone outside the
        // team before G3.
        introSignedIn: "This deletes your health information from this phone, your other phones and our servers. Your account stays, so you can keep using the app.",
        // RF-162: when the other phones follow. Only when signed in, and only together with `confirmBodySignedIn` (Dr.
        // Fatima, 23 Dec 2026; signed for team builds, LEGAL until counsel).
        otherPhonesSignedIn: "On your other phones, your health information is deleted the next time you open the app there, signed in and with an internet connection. If you're giving a phone away, delete the app from it first.",
        deletedTitle: "What's deleted",
        deleted: {
          answers: 'Your answers from check-ins, weekly reviews and other questions',
          logs: 'Meals, activities and extras you logged',
          numbers: 'Health numbers, lab reports, waist and weight you added',
          fromHealthApp: 'Steps, sleep and other data copied from {healthApp}',
          tobacco: 'Your tobacco answers and your quit plan',
          wheelchair: 'Your answer about using a wheelchair',
          focusAndWhy: 'Your main focus and what you want to stay healthy for',
          history: 'Your score history and focus history',
        },
        keptTitle: 'What stays',
        kept: {
          account: "Your account, and your paid plan if you have one. Deleting doesn't cancel it.",
          profile: 'Your birth year, sex, height and typical day',
          // Until Family is on (`isFamilyOn`, RF-299; Dr. Fatima, 1 Jan 2027). `settings` comes back with F10.
          settingsNoBuddies: 'Your settings and reminders',
          settings: 'Your settings, reminders and buddies',
          // F10 (Dr. Fatima, 22 Dec 2026): replaces `settings` when something is shared, or the app can't tell.
          settingsAndSharing: 'Your settings, reminders and buddies, and what you chose to share with them',
          choices: 'A record of what you agreed to and turned off. We keep it to show we followed your choices.',
          healthApp: 'Everything in {healthApp}. We only delete our copy.',
        },
        // Only while health information is on. Decision 58, Round 20 words (Dr. Fatima, F15 checklist 9.5 item 2):
        // steps come back from the next midnight, sleep from now. No "tomorrow" (wrong between 00:00 and 03:59).
        restartLine:
          'Your score will start again from the beginning. The app will copy sleep from {healthApp} again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first.',
        exportLine: 'To keep a copy, export your data first.',
        undoLine: "This can't be undone.",
        continue: 'Continue',
        cancel: 'Cancel',
        confirmTitle: 'Delete your health information now?',
        confirmBody: "It's deleted from this phone straight away. This can't be undone.",
        // RF-08: compliance 3.3 item 8. RF-162: names this phone and our servers only (Dr. Fatima, 23 Dec 2026; LEGAL).
        confirmBodySignedIn: "It's deleted from this phone and our servers straight away. Backup copies are removed within 30 days. This can't be undone.",
        confirm: 'Delete',
        keep: 'Keep it',
        working: 'Deleting your health information…',
        doneTitle: 'Your health information is deleted',
        doneBody: 'Your account and settings are still here. You can start adding again whenever you like.',
        // RF-08: signed in and offline, the server part is still to come (E2). RF-162: it needs the app open and signed
        // in, not only a connection (Dr. Fatima, 23 Dec 2026; signed for team builds, LEGAL until counsel).
        doneServerPending: "Your health information is deleted from this phone. It will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too.",
        // RF-183: the app's copy of an export file that couldn't be deleted. Dr. Fatima, 25 Dec 2026 (signed for team
        // builds, LEGAL until counsel, L6). `...ServerPending`: while a deletion still has to be sent from this phone, or
        // the app can't tell. No "Deleting the app ..." then: it could stop that deletion.
        doneExportLeft: "The app's copy of an export file with personal information couldn't be deleted from this phone yet. The app tries again the next time it starts. Deleting the app also removes this copy.",
        doneExportLeftServerPending: "The app's copy of an export file with personal information couldn't be deleted from this phone yet. The app tries again the next time it starts.",
        // RF-158, new ending RF-183: the same for a meal photo. Dr. Fatima, 25 Dec 2026 (LEGAL until counsel, L6).
        donePhotoLeft: "A photo used for AI reading couldn't be deleted from this phone yet. The app tries again the next time it starts. Deleting the app also removes the photo.",
        donePhotoLeftServerPending: "A photo used for AI reading couldn't be deleted from this phone yet. The app tries again the next time it starts.",
        // RF-183: instead of `doneServerPending` when an export file or a photo is left: its first sentence would not be
        // true then. Dr. Fatima, 25 Dec 2026 (LEGAL until counsel, L12).
        doneServerPendingFileLeft: "Your health information will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too.",
        // Only while health information is off.
        doneOffLine: 'Your score stays off. You can turn it back on in Me.',
        done: 'Done',
        failedTitle: "Your health information wasn't deleted",
        failedBody: 'Something stopped it, and nothing was changed. You can try again.',
        retry: 'Try again',
        notNow: 'Not now',
      },
      // F15 account deletion. Halimat's final English (other-screens section 3, Round 19), signed off by Dr. Fatima
      // (F15 checklist 9.5, Round 20; HW done, every line LEGAL until counsel answers L6). Phone-only keys are the plain
      // ones; `…SignedIn`, `deleted.account`, `deleted.buddies` and `unknown*` are for signed-in builds and leave the
      // team only after G3. `familyPayerLine` and `deleted.family` wait for Family; `exportLine` waits for the Export
      // my data screen. `{store}` is the purchase store (RevenueCat) in `storeNotice` and `donePlanLine`, and this
      // phone's store in `manageSubscription`.
      deleteAccount: {
        row: 'Delete my account',
        title: 'Delete your account?',
        intro: 'This deletes everything {app} has saved on this phone. Afterwards, the app starts again from the welcome screen.',
        introSignedIn:
          'This deletes your account and everything in it, from this phone and from our servers. Afterwards, the app starts again from the welcome screen.',
        storeNotice: "Deleting your account doesn't cancel your paid plan. To stop paying, cancel it in {store} first.",
        storeNoticeAnyStore:
          "If you have a paid plan, deleting your account doesn't cancel it. To stop paying, cancel it in the store where you bought it, before you delete.",
        storeApple: 'App Store',
        storeGoogle: 'Google Play',
        manageSubscription: 'Open subscriptions in {store}',
        familyPayerLine: "Your family plan ends, and the people in it go back to the free plan. Their own information isn't deleted.",
        deletedTitle: "What's deleted",
        deleted: {
          account: 'Your account and sign-in',
          health: 'Your health information, score history, check-ins and logs',
          profile: 'Your profile and settings, including reminders and app lock',
          buddies: 'Your buddy connections',
          family: 'Your family plan membership',
        },
        keptTitle: 'What stays',
        keptHealthApp: 'Everything in {healthApp}. We only delete our copy.',
        keptPaidPlan: 'Your paid plan, if you have one, until you cancel it in the store',
        // "export your data" is the link to Export my data.
        exportLine: 'To keep a copy, export your data first.',
        undoLine: "This can't be undone.",
        continue: 'Continue',
        cancel: 'Cancel',
        confirmTitle: 'Delete your account now?',
        confirmBody: "Everything is deleted from this phone straight away. This can't be undone.",
        confirmBodySignedIn:
          "Your information is deleted from this phone and our servers straight away, and from backup copies within 30 days. This can't be undone.",
        confirm: 'Delete account',
        keep: 'Keep account',
        working: 'Deleting your account…',
        offlineTitle: 'No internet connection',
        offlineBody: 'To delete your account, connect to the internet and try again. Nothing was changed.',
        failedTitle: "Your account wasn't deleted",
        failedBody: 'Something stopped it, and nothing was changed. You can try again.',
        unknownTitle: "We couldn't check if your account was deleted",
        unknownBody:
          "We didn't hear back from our servers, so your account may already be deleted. Check your internet connection, then tap Try again to finish.",
        wipeFailedTitle: 'Your account is deleted',
        // RF-145 (Seima, 23 Dec 2026; batch 21 row 17). Meaning checked by Dr. Fatima, 23 Dec 2026. NEEDS NATIVE REVIEW,
        // LEGAL until counsel. "Tries again", never "finishes".
        wipeFailedBody:
          'Some of your information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information.',
        // RF-183: the same without its last sentence, while a health deletion may still have to be sent from this phone.
        // Change both together.
        wipeFailedBodyServerPending:
          'Some of your information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it.',
        doneTitle: 'Your account is deleted',
        doneBody: 'Everything {app} saved on this phone has been deleted.',
        doneBodySignedIn: 'Your information has been deleted from this phone and our servers. Backup copies are deleted within 30 days.',
        donePlanLine: 'Your paid plan in {store} is still active. To stop paying, cancel it there.',
        done: 'Done',
        // Onboarding screen 1, once, only when the wipe was finished at start-up.
        deletedNotice: 'Your account is deleted.',
        // Round 22 receipt states (Halimat #148, other-screens 3; hosted builds only). {supportEmail} comes from the
        // app's `support.email` config, never typed into the string.
        keepAccount: 'Keep my account',
        keptToast: "We'll stop reminding you to finish deleting your account.",
        signInAgainBody: 'Sign in again to finish deleting your account.',
        signIn: 'Sign in',
        capBody: "This can't be finished from the app, and nothing was changed. Email us at {supportEmail} and we'll delete your account for you.",
        capBodyWeb:
          "This can't be finished from the app, and nothing was changed. You can delete your account on our website, or email us at {supportEmail}.",
        emailUs: 'Email us',
        emailSubject: 'Delete my {app} account',
        openWebDelete: 'Open the deletion page',
        retry: 'Try again',
        notNow: 'Not now',
      },
    },
  },
  // Sign-out and the account mismatch screen (architecture 5.3.3). Halimat's final English (other-screens "Sign out and
  // the account mismatch screen", 4 Dec 2026), signed off by Dr. Fatima 4 Dec (four changes applied). Deletion lines
  // LEGAL until counsel (W10). Inventory rows 684-699. {healthApp} as in `deleteAccount.keptHealthApp`.
  // `unsynced.body` / `mismatch.unsyncedBody` count `pending`; both `stuckLine` keys count `stuck` (parked changes).
  // `mismatch.methodHint`: ICU select on {method} (apple, google; email falls to other); ask state only, and only
  // when `sync_state.syncedProvider` is known.
  account: {
    signOutRow: 'Sign out',
    // Sign-in outside onboarding (RF-29, architecture 5.3.3): Me while signed out, the mismatch screen, a lost session.
    // English confirmed by Halimat (#271, other-screens section 7) and approved by Dr. Fatima; AZ/JA drafts by Seima (batch 10).
    signInRow: 'Sign in',
    signIn: {
      body: 'Sign in to back up your information to your account, so you can also use it on another phone.',
      unavailable: "Signing in isn't ready yet. Your information stays on this phone.",
    },
    signOut: {
      title: 'Sign out on this phone?',
      body: 'Everything in your account stays on our servers, and comes back to this phone when you sign in again. On this phone, the app removes your information and starts again from the welcome screen.',
      settingsLine:
        "App lock, your language and unit choices, your Need help country and your reminder settings are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop.",
      // RF-210 (Dr. Fatima, 26 Dec 2026, ruling 4.1): what a sign-out deletes for good. `export` holds the words of
      // `me.privacy.export.linkWords` once.
      onlyHere: {
        heading: 'Saved only on this phone',
        intro: "If you sign out now, these are deleted and won't come back:",
        unfinishedReview: 'The answers in your unfinished weekly review',
        sleepTimes: 'The sleep times you confirmed',
        logDetails: 'Some details of your food and drink logs, such as amounts of alcohol',
        setupAnswers: 'Some setup answers: what you want to stay healthy for, including anything you wrote yourself, and how many cigarettes a day, if you smoke',
        export: 'To keep a copy, export your data first.',
      },
      // F10 (Dr. Fatima, 22 Dec 2026): when an item is on, or the phone can't tell (family.md 12.4).
      buddiesLine: 'Your buddies can still see anything you share with them. To stop, turn it off in Family first.',
      healthAppLine: 'Nothing in {healthApp} changes.',
      confirm: 'Sign out',
      cancel: 'Cancel',
      checking: 'Saving your latest changes to your account…',
      working: 'Signing out and removing your information from this phone…',
      failed: "Signing out didn't finish. Nothing was deleted from this phone. You can try again.",
      retry: 'Try again',
      // RF-145 (Seima, 23 Dec 2026; batch 21 row 18). Meaning checked by Dr. Fatima, 23 Dec 2026. NEEDS NATIVE REVIEW,
      // LEGAL until counsel. "Tries again", never "finishes".
      wipeFailed:
        "Signing out didn't finish. Some of your information is still on this phone. Tap Try again to finish. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information.",
      // RF-183: the same without its last sentence, while a health deletion may still have to be sent from this phone.
      // Change both together.
      wipeFailedServerPending:
        "Signing out didn't finish. Some of your information is still on this phone. Tap Try again to finish. If you close the app instead, it tries again the next time you open it.",
      doneNotice: "You're signed out.",
    },
    unsynced: {
      title: "Some changes aren't in your account yet",
      body: "{count, plural, one {# change hasn't} other {# changes haven't}} reached your account yet. Check your internet connection, then tap Try again. If you sign out now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone.",
      stuckTitle: "Some changes can't reach your account",
      stuckLine:
        "{count, plural, one {# change couldn't} other {# changes couldn't}} be saved to your account. Trying again won't help, but updating the app may. If you sign out now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone.",
      // RF-89 (#273): held onboarding copies with the health-data consent off; no count. Dr. Fatima's English (LEGAL until
      // counsel, like the other deletion lines), Halimat's placement (other-screens, sign-out). Sign-out only.
      heldLine:
        "Some of your details are saved only on this phone, because “Health information for your score” is off in Me. If you sign out now, they are deleted from this phone. This can't be undone.",
      // F10 (Dr. Fatima, 22 Dec 2026): an off, remove or block that hasn't reached the server. `buddiesLine` replaces the
      // lines per person after health information was turned off.
      buddyLine: "{name} may still see what you shared. If you sign out now, this change won't be made.",
      buddiesLine: "Your buddies may still see what you shared. If you sign out now, this change won't be made.",
      retry: 'Try again',
      confirm: 'Sign out anyway',
      cancel: 'Cancel',
    },
    // Sign-out with a health delete not yet on the server (F15 E2). Body: Dr. Fatima's wording (review on #261).
    erasePending: {
      title: 'Your health information is still in your account',
      body:
        "You deleted your health information on this phone, but the delete hasn't reached our servers yet, so they still have a copy. Check your internet connection, then tap Try again. If you sign out now, the copy stays on our servers until you sign in with this account on this phone again. It's deleted then, before anything comes back to the phone. If you sign in on another phone, or after reinstalling the app, the copy may come back there. Use Delete my health information again to delete it.",
    },
    mismatch: {
      title: 'This phone has information from another account',
      body: 'The information on this phone belongs to the account used here before, not the one you just signed in with. Nothing has moved between the two accounts. You can sign in with the earlier account, or delete the information on this phone and continue.',
      methodHint:
        '{method, select, apple {The earlier account used Sign in with Apple.} google {The earlier account used Sign in with Google.} other {The earlier account used an email address to sign in.}}',
      signInEarlier: 'Sign in with the earlier account',
      deleteData: 'Delete the information on this phone',
      deleteTitle: 'Delete the information on this phone?',
      deleteBody:
        'This deletes everything {app} has saved on this phone. Whatever is already in the earlier account stays there, on our servers. Then you continue with the account you just signed in with, and its own information comes to this phone.',
      deleteConfirm: 'Delete and continue',
      checking: 'Checking the information on this phone…',
      unsyncedTitle: "Some changes aren't in the earlier account yet",
      unsyncedBody:
        "{count, plural, one {# change on this phone hasn't} other {# changes on this phone haven't}} reached the earlier account. To keep {count, plural, one {it} other {them}}, sign in with the earlier account. If you delete now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone.",
      stuckTitle: "Some changes can't reach the earlier account",
      stuckLine:
        "{count, plural, one {# change on this phone couldn't} other {# changes on this phone couldn't}} be saved to the earlier account. Signing in with the earlier account and updating the app may help. If you delete now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone.",
      deleteUnsyncedConfirm: 'Delete anyway',
      working: 'Deleting the information on this phone…',
      failed: "The information on this phone wasn't deleted, and nothing was changed. You can try again.",
      // RF-145 (Seima, 23 Dec 2026; batch 21 row 19). Meaning checked by Dr. Fatima, 23 Dec 2026. NEEDS NATIVE REVIEW,
      // LEGAL until counsel. "Tries again", never "finishes".
      wipeFailed:
        "Some of the earlier account's information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information.",
      // RF-183: the same without its last sentence, while a health deletion may still have to be sent from this phone.
      // Change both together.
      wipeFailedServerPending:
        "Some of the earlier account's information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it.",
      doneNotice: "The earlier account's information is deleted from this phone.",
      // RF-126: these replace `title`, `body` and `deleteBody` when nobody is signed in. Dr. Fatima, 22 Dec 2026
      // (other-screens section 3, "RF-126 additions"). `deleteBodySignedOut` is LEGAL until counsel (W10).
      titleSignedOut: 'Sign in to see the information on this phone',
      bodySignedOut:
        'It belongs to the earlier account, the one used here before another account signed in. Sign in with the earlier account to see it, or delete it from this phone.',
      deleteBodySignedOut:
        'This deletes everything {app} has saved on this phone. Whatever is already in the earlier account stays there, on our servers. Then the app starts again from the welcome screen.',
    },
    // RF-126: the app can't read whose information is on this phone. Dr. Fatima, 22 Dec 2026 (other-screens section 3).
    // Never "your information", "still on this phone" or "nothing was deleted": the app can't know. The rest of the
    // screen reuses `app.name`, `common.tryAgain`, `common.loading` and `help.link`.
    unreadable: {
      title: "{app} can't open right now",
      body: "The app couldn't read what is saved on this phone. Try again, or close the app and open it again. Keep the app installed: deleting it can remove information that isn't saved anywhere else.",
    },
    // RF-191: the information saved on this phone is there, but its key is gone (a restored phone). Dr. Fatima, 25 Dec 2026.
    // LEGAL until counsel (both `confirmBody` versions, with RF-189). As in `unreadable`, never "your information".
    keyMissing: {
      title: "What is saved on this phone can't be opened",
      body: "It is locked, and the app can't find the key that unlocks it. This can happen after moving to a new phone or restoring from a backup. If you still have your old phone, look there first. To use the app here, you need to start again.",
      startOver: 'Start again',
      confirmTitle: 'Delete what is saved here and start again?',
      confirmBody: "This deletes everything the app has saved on this phone. This can't be undone.",
      // The build where people can sign in. A blank line starts a new paragraph.
      confirmBodyWithAccounts: "This deletes everything the app has saved on this phone.\n\nIf you have an account, what is already in it stays on our servers, and you can get it back by signing in. Anything not saved in an account will be lost. This can't be undone.\n\nIf you recently asked to delete your health information, check after you sign in. If it's still there, delete it again.\n\nIf you recently asked to delete your account, the app can't tell you later if that was finished. To be sure, sign in the same way as before and delete your account again, before you add anything new. If it was already deleted, signing in makes a new, empty account, and you can delete that one too.",
      confirm: 'Delete and start again',
      wipeFailed: 'Some of the information saved on this phone is still here. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it.',
    },
    // MOB-006: the same screen when what is saved can't be read. Dr. Fatima, 31 Dec 2026. LEGAL until counsel. Never that
    // nothing was deleted or that it is safe: the app can't know.
    damaged: {
      body: "The app can't read it. You can try again, but that is unlikely to help. To use the app here, you need to start again. That deletes what the app has saved on this phone. We'll ask you once more before anything is deleted.",
    },
    // MOB-006: the database is newer than the app, or the phone is full. Dr. Fatima, 31 Dec 2026. Nothing is deleted here.
    needsUpdate: {
      title: "This version of {app} can't open what is saved here",
      body: "Look for an update to the app. If there is one, install it and open the app again. If not, try again later. Keep the app installed: deleting it can remove information that isn't saved anywhere else.",
    },
    phoneFull: {
      title: "There isn't enough free space on this phone",
      body: "{app} needs some free space to open. Remove things you no longer need, such as old videos, then tap Try again. Keep this app installed: deleting it can remove information that isn't saved anywhere else.",
    },
  },
  // Health numbers F7, number pad entry (docs/design/health-numbers.md 4, 5; part 1). Every string is Dr. Fatima's
  // signed English, byte for byte: ruling 8 (entry, checks, safety lines) and ruling 11 (the design's H strings, signed
  // 12 Dec 2026), docs/compliance/health-numbers-ruling-2026-12-05.md. Any change to the English goes back to her. The
  // safety lines and the confirm sheet's wording still wait for the physician (ruling 10, open item 1). Never "high",
  // "low", "normal" or a range here (ruling 3). `list.helper` was signed again on 27 Dec 2026
  // (RF-193), and so were `delete.body` and `edit.discardTitle`. Keys for the lab photo come with F7 part 3.
  healthNumbers: {
    step: '{step} of {count}',
    entry: {
      bp: {
        title: 'Blood pressure',
        top: 'Top number (systolic)',
        bottom: 'Bottom number (diastolic)',
      },
      sugar: {
        title: 'Blood sugar',
        which: 'Which test is it?',
        hba1c: 'HbA1c',
        fasting: 'Fasting blood sugar',
        helper: "Only HbA1c or a fasting test counts here. Readings after eating aren't used.",
      },
      chol: {
        title: 'Cholesterol',
        which: 'Which value is it?',
        ldl: 'LDL cholesterol',
        nonHdl: 'Non-HDL cholesterol',
        helper: "Use the LDL or non-HDL value from your report. Total and HDL cholesterol aren't used.",
      },
      unit: 'Unit',
      date: 'Date measured',
      save: 'Save reading',
      saved: 'Reading saved.',
    },
    check: {
      blocked: "This doesn't look like a {number} reading. Check the number and the unit.",
      unit: "This looks like it's in {unit}.",
      unitButton: 'Change to {unit}',
      bpOrder: 'The top number should be larger than the bottom number. Check both.',
      futureDate: "The date can't be in the future.",
      confirmTitle: 'Please check this reading',
      confirmBody: 'You entered {value} {unit}. Is that right?',
      confirmYes: 'Yes, save it',
      confirmChange: 'Change it',
    },
    // Inside the confirm sheet only (ruling 4). Wording waits for the physician (ruling 10, open item 1).
    safety: {
      urgent: 'If you feel unwell now, call {emergencyNumber}.',
      callButton: 'Call {emergencyNumber}',
      remeasure: 'If you measured it just now, rest for 5 minutes and measure again.',
      doctor: 'If you have questions about this reading, talk to your doctor.',
    },
    // One full sentence per field, no {field} placeholder (ruling 11.5 note 1). Shown under the disabled "Next".
    needField: {
      top: 'Fill in the top number to continue.',
      bottom: 'Fill in the bottom number to continue.',
      value: 'Fill in the number to continue.',
      type: 'Choose the test type to continue.',
      unit: 'Choose the unit to continue.',
      date: 'Choose the date to continue.',
    },
    needAnswer: 'Choose an answer to save.',
    nextField: 'Next field',
    when: {
      value: '{when} · Change',
      otherDay: 'Another day',
      // The calendar (2d). The three A11y texts are read aloud only.
      year: 'Year',
      month: 'Month',
      previousMonthA11y: 'Previous month',
      nextMonthA11y: 'Next month',
      chooseMonthA11y: '{month}. Choose month and year',
    },
    // Read out instead of the unit symbol (design 4.5).
    unitA11y: {
      percent: 'percent',
      mmolPerMol: 'millimoles per mole',
      mmolPerL: 'millimoles per litre',
      mgPerDl: 'milligrams per decilitre',
      mmHg: 'millimetres of mercury',
    },
    saveError: "Couldn't save that. Try again.",
    discard: {
      title: 'Discard this reading?',
      keep: 'Keep editing',
      confirm: 'Discard',
    },
    // Past readings, change and delete (health-numbers 6 and 7; 2c). `list.helper` was signed again with 2h (step 1
    // rulings 5.7): only in the list, never beside the question about the target range.
    list: {
      fromLab: 'From a lab report',
      helper: "The latest reading of each number counts in your score if it's from the last 12 months and you answered that it's in the target range your doctor gave you. All your readings are kept here.",
      // With blood pressure from the health app (2b): in place of `helper` once it is switched on. Signed 27 Dec 2026.
      helperHealthApp: "For each number, only the latest reading you've answered for can count in your score. It counts if it's from the last 12 months and you answered that it's in the target range your doctor gave you. Readings you've answered for are kept here. If you haven't answered for a reading from another health app, a newer one replaces it.",
      fromHealthApp: 'From another health app',
      notAnswered: "Not answered yet, so it doesn't count in your score.",
      numbersElsewhere: "The numbers aren't on this phone. They're kept only on the phone that read them.",
      showOlder: 'Show older',
      loadError: "Couldn't load your readings. Try again.",
    },
    // The page of a blood pressure from the health app (7.1). Beside every number, the same words.
    imported: {
      notChecked: "The app doesn't check these numbers or warn you about them.",
    },
    // Leaving blood sugar out of the score (health-numbers 5.2; Dr. Fatima, 5 and 12 Dec 2026).
    sugar: {
      leaveOut: 'Leave blood sugar out of my score',
      leaveOutHelper: 'Your score is then worked out without it.',
      leftOut: 'Left out of your score',
      addBack: 'Count it again',
    },
    a11y: {
      bp: '{top} over {bottom}',
    },
    edit: {
      title: 'Change reading',
      delete: 'Delete this reading',
      discardTitle: 'Discard your changes?',
      gone: 'This reading was deleted.',
    },
    delete: {
      title: 'Delete this reading?',
      body: 'It will be deleted from all your phones. Your score may change.',
      bodyHealthApp: "This deletes the reading in this app, on all your phones. It isn't deleted from the health app it came from. It normally won't come back to this app. If it does, you can delete it again. Your score may change.",
      keep: 'Keep it',
      confirm: 'Delete',
    },
    deletedToast: 'Reading deleted.',
  },
  // In-app settings text (F7Q1 option a, Hirao, PR #299): never under `notifications.*`, which is lock-screen text
  // only. Me -> Notifications (NT7); signed by Dr. Fatima 12 Dec 2026 (notifications.md item 6). The screen comes later.
  settings: {
    // The row in Me and the page title.
    connectedData: 'Connected data',
    units: {
      weight: 'Weight',
      length: 'Height and waist',
      ftIn: 'ft and in',
      ft: 'ft',
      feetInches: '{feet}\u00A0ft {inches}\u00A0in',
      kgA11y: 'kilograms',
      lbA11y: 'pounds',
      cmA11y: 'centimetres',
      ftA11y: 'feet',
      ftInA11y: 'feet and inches',
      inA11y: 'inches',
    },
    // Language (step 1, 1c). English signed by Dr. Fatima, 26 Dec 2026 (step1-2026-12-26/texts.md). With the units since 1e.
    language: {
      heading: 'Language',
      buttonA11y: 'Language: {language}',
      title: 'Language and units',
      summary: '{language} · {weightUnit} · {lengthUnit}',
    },
    // Me → Extras, and the card of a past week. Signed by Dr. Fatima, 2 Jan 2027.
    extras: {
      title: 'Extras',
      everyDay: 'Show Extras every day',
      helper: 'When this is off, you see them on Sundays.',
    },
    notifications: {
      showDetails: 'Show details in notifications',
      detailsHelper: 'Your notifications stay neutral either way. Nothing about your health shows on your lock screen.',
      // Me → Notifications (step 1, 1d). English signed by Dr. Fatima, 26 Dec 2026 (step1-2026-12-26/texts.md); `review.timeHelper`
      // on 4 Dec 2026. The paths say where to go, as `snap.cameraOff` does.
      title: 'Notifications',
      summaryCheckIn: 'Check-in at {time}',
      summaryReview: 'Review on {day}',
      summarySeparator: ' · ',
      summaryOff: 'Reminders are off',
      time: 'Time',
      quietHours: 'No reminders between {from} and {to}, unless you chose a check-in time then.',
      askBody: 'Reminders need your OK to show on this phone.',
      turnOn: 'Turn on',
      blockedTitle: "Reminders are off in your phone's settings",
      iosPath: 'Settings → Apps → {appIcon} → Notifications',
      androidPath: 'Settings → Apps → {appIcon} → Notifications',
      // Read in place of each arrow in the paths (permissions.md 9).
      pathArrowA11y: ', then ',
      checkIn: {
        heading: 'Daily check-in',
        switch: 'Check-in reminder',
        timeA11y: 'Check-in time, {time}',
      },
      review: {
        heading: 'Weekly review',
        day: 'Review day',
        switch: 'Weekly review reminder',
        timeA11y: 'Review time, {time}',
        nextOn: 'Your next review is on {date}.',
        scoreOff: 'The weekly review is off while your score is off.',
        scorePaused: 'The weekly review is paused while your score is paused.',
        timeHelper: 'Any time between {from} and {to}',
      },
    },
    // Help and contact (step 1, 1f). English signed by Dr. Fatima, 26 Dec 2026 (step1-rulings-2026-12-26.md 5.12). `beforeEmail` names
    // the Need help screen: the words are those of `help.link`.
    help: {
      title: 'Help and contact',
      beforeEmail: "If you email us, please leave out health details if you can. We can't give medical advice, and we may not read your email the same day. If you need help now, open Need help?",
      copyAddress: 'Copy address',
      addressCopied: 'Address copied',
      noEmailApp: 'No email app opened. You can copy the address.',
      privacyPolicy: 'Privacy policy',
      terms: 'Terms of use',
      appVersion: 'App version: {version}',
    },
  },
  // Me → Connected data (docs/design/connected-data.md 6). Signed by Dr. Fatima, 27 Dec 2026. `savedStays`:
  // its last sentence changed later that day; it is true before and after the score history fix (SCO-002).
  connectedData: {
    latest: 'Latest data: {date}',
    today: 'today',
    yesterday: 'yesterday',
    latestA11y: '{item}, latest data {date}',
    nothingRecent: 'No data found for the last 30 days.',
    nothingYet: 'Nothing has arrived yet.',
    found: 'Found in {healthApp}.',
    offInHealthConnect: 'Off in Health Connect',
    savedStays: "If you turn an item off, the app stops reading it. Data the app doesn't save, such as your steps, no longer shows. What's already saved stays, but your recent scores may change.",
    savedDelete: 'To delete it, go to Me → Privacy and data → Delete my health information. That deletes all your health information, not just one item. A few details stay, such as your birth year, sex and height. The app shows you what stays before you delete.',
    help: 'Choose what {app} can read',
    helpStep1: 'Open the Health app.',
    helpStep2: 'Tap your picture or initials at the top.',
    helpStep3: 'Tap Apps, then {appIcon}.',
    helpStep4: 'Turn items on or off.',
    item: {
      steps: 'Steps',
      sleep: 'Sleep',
      workouts: 'Workouts',
      workoutsHealthConnect: 'Workouts',
      weight: 'Weight',
      height: 'Height',
    },
  },
  // RF-154 (permissions 7.1): Health Connect refused twice, so Android may no longer show its prompt.
  // Signed by Dr. Fatima, 23 Dec 2026.
  permissions: {
    hc: {
      cancelledTwiceTitle: 'Turn on access in Health Connect',
      cancelledTwiceBody: 'To bring in your steps and sleep, open Health Connect and allow {appIcon}.',
      open: 'Open Health Connect',
    },
  },
  // Local reminders (stories NT1, NT2, NT4). Halimat's copy, notifications.md "Reminder copy (round 26)" (PR #194);
  // signed off by Dr. Fatima, 4 Dec 2026 (self-harm-sheet rulings 5.1; F-08). No title: the body is the whole
  // notification.
  notifications: {
    checkIn: { body: 'Your check-in is ready when you are.' },
    weeklyReview: { body: 'Your week is ready to look back on.' },
    // The Android notification channel's name, shown in the phone's settings for the app.
    channel: { reminders: 'Reminders' },
  },
} as const
