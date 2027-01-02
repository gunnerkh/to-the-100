import type { TranslationResource } from '../types'

// NEEDS NATIVE REVIEW: proposals from Seima, not yet checked by a native Azerbaijani speaker.
export const az: TranslationResource = {
  app: {
    name: '{app}',
  },
  tabs: {
    home: 'Ana səhifə',
    progress: 'İrəliləyiş',
    family: 'Yaxınlar',
    me: 'Profil',
    // NEEDS NATIVE REVIEW: Sulaman's draft for the iOS screen-reader tab label.
    a11y: {
      label: '{label}, bölmə {position}, cəmi {count}',
      // RF-110 (Seima, 22 Dec 2026; batch 17 rows 1-2). "yenilik var" = there is something new.
      labelNew: '{label}, yenilik var, bölmə {position}, cəmi {count}',
      labelNewAndroid: '{label}, yenilik var',
    },
  },
  // NEEDS NATIVE REVIEW: `common`, `term`, `checkIn`, `home`, `help` and `onboarding` below. Glossary terms (G-numbers) use the
  // glossary's proposed Azerbaijani; every other line is Sulaman's draft for Seima and a native reviewer.
  // Not final. Lines marked LEGAL also need counsel; lines marked HW also need Dr. Fatima.
  common: {
    continue: 'Davam edin',
    skip: 'Keçin',
    notNow: 'İndi yox',
    looksRight: 'Düzdür',
    whyWeAsk: 'Niyə soruşuruq',
    yes: 'Bəli',
    no: 'Xeyr',
    notSure: 'Əmin deyiləm',
    readMore: 'Ətraflı',
    saved: 'Yadda saxlanıldı',
    pickTime: 'Vaxt seçin',
    makeItMyFocus: 'Həftənin hədəfi olsun',
    back: 'Geri',
    tryAgain: 'Yenidən cəhd edin',
    actionError: 'Bu alınmadı. İnternet bağlantınızı yoxlayın, sonra yenidən cəhd edin.',
    loading: 'Yüklənir…',
    close: 'Bağlayın',
    // Seima, 1 Dec 2026 (inventory 607, G106; needs native review): not "OK" (G75), not "Bəli" (a yes, not an acknowledgement)
    ok: 'Oldu',
    done: 'Hazırdır',
    changesSaved: 'Dəyişikliklər yadda saxlanıldı.',
    clear: 'Silin',
    // RF-60, Seima 17 Dec 2026: NEEDS NATIVE REVIEW (batch 15). `aiConsent.saveError` without "Seçiminiz".
    saveError: 'Yadda saxlanılmadı. Yenidən cəhd edin.',
    // RF-250, Seima 1 Jan 2027. Meaning approved by Dr. Fatima, 1 Jan 2027. NEEDS NATIVE REVIEW (batch 34).
    notSaved: {
      healthOff: 'Yadda saxlanılmadı, çünki sağlamlıq məlumatlarınızdan istifadə söndürülüb.',
      agreementNeeded: 'Yadda saxlanılmadı. Əvvəlcə sağlamlıq məlumatları üzrə razılıq mətninə cavab verin.',
      updateFirst: 'Yadda saxlanılmadı. Əvvəlcə tətbiqi yeniləyin, sonra sağlamlıq məlumatları üzrə razılıq mətninə cavab verin.',
    },
    // NEEDS NATIVE REVIEW (batch 27, step 1).
    save: 'Yadda saxlayın',
    // NEEDS NATIVE REVIEW: Sulaman's draft for F7 entry, from the words already used for these elsewhere in this file.
    next: 'Növbəti',
    today: 'Bu gün',
    yesterday: 'Dünən',
    stepper: {
      decrease: 'Azaldın: {label}',
      increase: 'Artırın: {label}',
      notSet: 'Seçilməyib',
    },
  },
  term: {
    pillar: {
      activity: 'Hərəkət',
      fitness: 'Dözümlülük və güc',
      sleep: 'Yuxu',
      body: 'Bədən',
      food: 'Yemək',
      smokeFree: 'Tütünsüz',
      alcohol: 'Spirtli içkilər',
      mood: 'Əhval',
      familyFriends: 'Ailə və dostlar',
      purpose: 'Həyat məqsədi',
      healthNumbers: 'Sağlamlıq göstəriciləri',
    },
    level: {
      gettingStarted: 'Başlanğıc',
      good: 'Yaxşı',
      great: 'Əla',
    },
    mood: {
      veryLow: 'Çox qəmgin',
      low: 'Bir az qəmgin',
      okay: 'Pis deyil',
      happy: 'Şad',
      veryHappy: 'Çox şad',
      question: 'Bu gün özünüzü necə hiss edirsiniz?',
    },
  },
  // NEEDS NATIVE REVIEW: Seima's drafts (PR #43) where she has a row, Sulaman's drafts for the rest.
  checkIn: {
    sheet: {
      title: 'Gündəlik qeyd',
      closeA11yLabel: 'Gündəlik qeydi bağlayın',
    },
    progress: 'Cavablanıb: {answered}/{total}',
    progressA11yLabel: 'Cavab verilən suallar: {answered}, cəmi {total}',
    nothingAnswered: 'Yadda saxlamaq üçün istənilən suala cavab verin və ya bağlayıb sonra qayıdın.',
    saveError: 'Son cavabınız yadda saxlanılmadı. Yenidən cəhd edin.',
    loadError: 'Gündəlik qeydi indi açmaq mümkün olmadı. Yenidən cəhd edin.',
    editHint: 'Bunları sabah səhərə qədər dəyişə bilərsiniz.',
    editHintMorning: 'Bunları dəyişmək olar. Son vaxt: {time}.',
    clearA11yLabel: 'Cavabı silin: {card}',
    cardName: {
      sleep: 'yuxu',
      mood: 'əhval',
      drinks: 'spirtli içkilər',
      food: 'yemək',
      smokeFree: 'tütünsüz gün',
    },
    dayTag: {
      yesterday: 'Dünən · {date}',
    },
    sleep: {
      title: 'Ötən gecə',
      confirm: 'Təxminən {start} ilə {end} arası yatdınız?',
      confirmed: 'Yuxu: {start} ilə {end} arası',
      change: 'Dəyişin',
      // The time of falling asleep, not of going to bed: the sleep length is worked out from it. Dr. Fatima, 2 Jan 2027.
      fellAsleep: 'Yuxuya getmə vaxtı',
      wokeUp: 'Oyanma vaxtı',
      rested: 'Nə qədər dincəlmisiniz?',
      rested1: 'Çox yorğun',
      rested2: 'Yorğun',
      rested3: 'Pis deyil',
      rested4: 'Dinc',
      rested5: 'Tam dinc',
    },
    mood: {
      affectingQuestion: 'Əhvalınıza nə təsir edir?',
      work: 'İş',
      sleep: 'Yuxu',
      family: 'Ailə',
      health: 'Səhhət',
      money: 'Pul',
      other: 'Başqa',
    },
    drinks: {
      title: 'Bugünkü spirtli içkilər',
      titleYesterday: 'Dünənki spirtli içkilər',
      none: 'Heç',
      threeOrMore: '3 və ya daha çox',
      // HW: every "1 drink" size is 10 g of pure alcohol (glossary G52). Meaning approved by Dr. Fatima, 27 Dec
      // 2026 (step2-alcohol-strings.md 3). NEEDS NATIVE REVIEW: this text, both lists and `strongerDrinks`.
      helper: '1 içki təxminən bir kiçik pivə (250\u00A0ml), bir kiçik qədəh şərab (100\u00A0ml) və ya bir kiçik rümkə araqdır (30\u00A0ml).',
      countLabel: 'İçki sayı',
      voiceA11yLabel: 'İçkiləri səslə qeyd edin',
      fromLogs: 'Qeydlərinizdən: təxminən {count, plural, other {#\u00A0içki}}',
      sizesLink: 'İçki ölçülərinə baxın',
      oneDrinkTitle: '1 içki (təxminən 10 q spirt)',
      // HW: 10 g each (glossary G52). One size per line, "|" between the drink and its amount: the app never shows the "|"
      // (alcohol-questions.md 5). Each language has its own drinks, so the lists have different lengths.
      oneDrinkExamples: 'Pivə (5%) | 250\u00A0ml\nŞərab (12%) | 100\u00A0ml\nAraq, konyak və ya viski (40%) | 30\u00A0ml',
      containersTitle: 'Adi ölçülər',
      containerCounts: 'Bir banka pivə (330\u00A0ml) | təxminən 1,3 içki\nBöyük pivə (0,5\u00A0l) | təxminən 2 içki\nBir qədəh şərab (150\u00A0ml) | təxminən 1,4 içki\nBir şüşə şərab (750\u00A0ml) | təxminən 7 içki\nBir rümkə araq (50\u00A0ml) | təxminən 1,6 içki',
      strongerDrinks: 'İçki nə qədər tünddürsə, bir o qədər çox sayılır. Bir kokteyl 1 içkidən çox ola bilər.',
    },
    food: {
      question: 'Bu gün nə yediniz?',
      questionYesterday: 'Dünən nə yediniz?',
      vegetables: 'Tərəvəz',
      fruit: 'Meyvə',
      wholeGrains: 'Tam taxıl',
      beansSoy: 'Paxlalılar',
      nutsSeeds: 'Qoz-fındıq, tum',
      fish: 'Balıq və ya dəniz məhsulları',
      // HW: only the oils the score counts (scoring spec 6.2), never "any plant oil". Dr. Fatima, 2 Jan 2027.
      healthyOils: 'Zeytun, raps və ya küncüt yağı',
      noneOfThese: 'Bunların heç biri',
      limitQuestion: 'Bu gün bunlardan nəsə yeyib-içdiniz?',
      limitQuestionYesterday: 'Dünən bunlardan nəsə yeyib-içdiniz?',
      limitHelper: 'Kolbasa və sosiska, şirin içkilər, qızartma və fast-fud, şirniyyat və şirin xəmir, çox duzlu yeməklər',
      processedMeat: 'Kolbasa, sosiska',
      sugaryDrinks: 'Şirin içkilər',
      friedFast: 'Qızartma, fast-fud',
      sweets: 'Şirniyyat, şirin xəmir',
      verySalty: 'Çox duzlu yemək',
      limitPick: 'Yeyib-içdiklərinizi seçin.',
      snapOrSay: 'Şəkil və ya səslə qeyd',
      fromPhotos: 'Qeyd etdiyiniz yeməklərdən',
    },
    smokeFree: {
      question: 'Bu günü tütünsüz keçirdiniz?',
      questionYesterday: 'Dünəni tütünsüz keçirdiniz?',
      slipped: 'Bir az çəkdim',
      slippedReply: 'Eybi yoxdur. Tütünsüz keçən hər gün yenə də sayılır.',
      // Seima, 2 Dec 2026 (quit-plan 12.5; glossary G107, G108; needs native review). "elektron siqaret" as in
      // onboarding (batch 2 row 100), not "Veyp". "Bir az çəkdim" (G55) covers vaping too.
      questionVape: 'Bu günü elektron siqaretsiz keçirdiniz?',
      questionVapeYesterday: 'Dünəni elektron siqaretsiz keçirdiniz?',
      slippedReplyVape: 'Eybi yoxdur. Elektron siqaretsiz keçən hər gün yenə də sayılır.',
    },
    extras: {
      question: 'Bu gün daha nə etdiniz?',
      // Not "hədəf" in AZ: reserved for focus (glossary G41)
      water: 'Gündəlik su',
      sunscreen: 'Günəş kremi',
      outdoors: 'Təmiz havada',
      sauna: 'Sauna və ya hamam',
      mindful: 'Sakit dəqiqələr',
      hobby: 'Hobbi üçün vaxt',
      // Something new or out of the ordinary that day, not dangerous and not a long journey. Meaning checked by Dr. Fatima, 2 Jan 2027, for team builds. NEEDS NATIVE REVIEW (batch 53).
      adventures: 'Yeni təəssürat',
    },
  },
  // NEEDS NATIVE REVIEW. Home keys after doneMessage are Sulaman's drafts from the glossary (G02, G06-G08, G20-G27,
  // G40, G41, G46, G47, G53, G76) for Seima. Need help follows need-help.md 7.1 drafts.
  // NEEDS NATIVE REVIEW: `snap` and `ai` are Sulaman's drafts (glossary G47-G50, G89, G90 where they exist) for Seima
  // and a native reviewer.
  snap: {
    screen: {
      title: "Şəkil və ya səslə qeyd",
      intro: "Yeməkləri biz tanıyacağıq, siz isə yoxlayın.",
    },
    takePhoto: "Şəkil çəkin",
    sayIt: "Danışın",
    chooseFoodsInstead: "Yeməkləri özünüz seçin",
    chooseFoods: "Yeməkləri seçin",
    gallery: "Şəkil seçin",
    close: "Bağlayın",
    checking: "Bir az gözləyin…",
    offline: {
      button: "İnternet lazımdır",
      line: "Şəkil və səslə qeyd üçün internet lazımdır. Yeməkləri yenə də özünüz seçə bilərsiniz.",
      a11yLabel: "{label}. İnternet lazımdır. Hazırda əlçatan deyil.",
    },
    // New (Gunduz): Seima to confirm.
    unavailable: {
      line: "Şəkil və səslə qeyd bu telefonda hələ hazır deyil. Yeməkləri yenə də özünüz seçə bilərsiniz.",
    },
    cameraOff: {
      title: "{app} tətbiqi üçün kamera bağlıdır",
      body: "Əvəzində qalereyadan şəkil və ya yeməkləri özünüz seçə bilərsiniz. Kameradan istifadə etmək üçün onu telefonun ayarlarında açın.",
      gallery: "Qalereyadan seçin",
      openSettings: "Ayarları açın",
      iosPath: "Settings (Ayarlar) → Apps (Tətbiqlər) → {appIcon} → Camera (Kamera)",
      androidPath: "Ayarlar → Tətbiqlər → {appIcon} → İcazələr → Kamera",
    },
    voice: {
      title: "Danışın",
      // NEEDS NATIVE REVIEW (batch 33): the next three.
      prompt: "Nə yediyinizi və ya içdiyinizi deyin",
      examples: "Məsələn: «Mərci şorbası, çörək və salat» · «Alma, qoz-fındıq və bir stəkan ayran»",
      fieldLabel: "Yedikləriniz və ya içdikləriniz",
      hint: "Klaviaturadakı mikrofona toxunub danışın. Telefon bunu mətnə çevirəcək.",
      empty: "Əvvəlcə nəsə deyin və ya yazın.",
    },
    reading: {
      photo: "Yeməyiniz oxunur…",
      voice: "Dedikləriniz oxunur…",
      slow: "Hələ oxunur. Bu, bir neçə saniyə də çəkə bilər.",
      cancel: "Ləğv edin",
    },
    title: {
      meal: "Yeməyiniz",
      drink: "İçkiniz",
      voice: "Bizə dedikləriniz",
    },
    aiTag: "AI",
    aiLabel: "Bunu süni intellekt oxuyub. Düzgün olub-olmadığını yoxlayın.",
    checkLine: "Yoxlanmalı: {count, plural, other {#}}",
    photoDeleted: "Şəkil oxunduqdan sonra silindi.",
    photoA11yLabel: "Şəkliniz",
    transcript: "«{text}»",
    section: {
      food: "Yemək",
      drinks: "İçkilər",
      activity: "Hərəkət",
      people: "Başqaları ilə vaxt",
    },
    item: {
      countsAs: "Aid olduğu qrup: {groups}",
      groupSeparator: " · ",
      noGroup: "Heç bir qida qrupuna aid deyil",
      unsure: "Əmin deyilik · yoxlayın",
      unsureA11y: "Əmin deyilik, yoxlayın",
      change: "Dəyişin",
      changeA11yLabel: "Dəyişin: {name}",
      remove: "Silin",
      removeA11yLabel: "Silin: {name}",
      removed: "Silindi: {name}",
      undo: "Geri qaytarın",
      undoA11yLabel: "Geri qaytarın: {name}",
      minutes: "{count, plural, other {#\u00A0dəqiqə}}",
      minutesUnknown: "Müddət deyilməyib",
    },
    drink: {
      times: "{kind} × {count}",
      size: "{ml}\u00A0ml",
      sizeEach: "hər biri {ml}\u00A0ml",
      line: "{size} · təxminən {count, plural, other {#\u00A0içki}}",
    },
    drinkKind: {
      water: "Su",
      tea: "Çay",
      coffee: "Qəhvə",
      milkOrAyran: "Süd və ya ayran",
      fruitJuice: "Şirə",
      sugaryDrink: "Şirin içki",
      dietSoftDrink: "Şəkərsiz qazlı içki",
      beer: "Pivə",
      wine: "Şərab",
      spirits: "Araq, konyak və s.",
      sake: "Sake",
      shochu: "Şoçu",
      chuhaiOrHighball: "Çuhay və ya haybol",
      otherAlcohol: "Başqa içki",
    },
    activityKind: {
      walk: "Gəzinti",
      cycling: "Velosiped",
      housework: "Ev işləri",
      gardening: "Bağ işləri",
      swimming: "Üzgüçülük",
      strength: "Güc məşqi",
      other: "Başqa",
    },
    people: {
      family: "Ailə ilə",
      friends: "Dostlarla",
      call: "Telefonla danışıq",
    },
    add: {
      button: "Nəsə əlavə edin",
      title: "Nəsə əlavə edin",
      fieldLabel: "Yazın",
      placeholder: "Məsələn: dolma, salat, çay",
      suggestions: "Təkliflər",
      countsAs: "Aid olduğu qrup",
      add: "Əlavə edin",
      needsName: "Əvvəlcə adını yazın.",
    },
    edit: {
      title: "Dəyişin",
      drinkTitle: "İçkini dəyişin",
      name: "Ad",
      countsAs: "Aid olduğu qrup",
      anyOfThese: "Bunlardan nəsə var?",
      done: "Hazırdır",
      removeItem: "Bunu silin",
      kind: "Növ",
      notAlcohol: "Spirtsiz",
      size: "Həcm",
      otherSize: "Başqa həcm",
      otherSizeLabel: "Həcm, ml",
      strength: "Spirt dərəcəsi",
      strengthNotSure: "Əmin deyiləm",
      howMany: "Neçə",
      total: "Təxminən {count, plural, other {#\u00A0içki}}",
      activity: "Hərəkət",
      minutes: "Dəqiqə",
      who: "Kiminlə",
      percent: "{value}%",
    },
    empty: "Saxlanacaq heç nə qalmadı. Nəsə əlavə edin və ya bağlayıb imtina edin.",
    retake: "Yenidən çəkin",
    sayAgain: "Yenidən deyin",
    error: {
      dropped: "Bağlantı kəsildi, ona görə oxuya bilmədik. Heç nə saxlanmadı.",
      voice: "Yaxşı eşitmədik. Yenidən deyin və ya yazın.",
      typeIt: "Yazın",
      notCounted: "Bu, bugünkü süni intellekt qeydlərinin sayına daxil deyil.",
      saveFailed: "Saxlamaq alınmadı. Yenidən cəhd edin.",
    },
    discard: {
      title: "Bu qeyddən imtina edilsin?",
      bodyPhoto: "Bu şəkildən heç nə saxlanmayacaq.",
      bodyVoice: "Bundan heç nə saxlanmayacaq.",
      yes: "İmtina edin",
      no: "Yoxlamağa davam edin",
    },
    saved: "Bugünkü qeydlərə əlavə olundu.",
    // NEEDS NATIVE REVIEW (batch 33): the next two.
    leftOut: "Hərəkəti və başqaları ilə keçirdiyiniz vaxtı hələ yadda saxlaya bilmirik, ona görə onları əlavə etmədik.",
    nothingToSave: "Burada heç bir qida qrupu tapmadıq, ona görə yadda saxlamağa bir şey olmadı. Belə deyilsə, siyahıda dəyişiklik edin və ya nəsə əlavə edin.",
    // Needs native review (batch 25).
    notSaved: "Bir az əvvəlki qeydiniz yadda saxlanılmadı. Onu yenidən əlavə edə bilərsiniz.",
    limit: {
      trial: "Plus tarifi ilk ay pulsuzdur.",
      seePlus: "Plus tarifinə baxın",
    },
  },
  ai: {
    limit: {
      freeReached: "Bugünkü {count} süni intellekt qeydindən istifadə etdiniz. Yeməkləri yenə də özünüz seçə bilərsiniz.",
      fairUseReached: "Bu gün çox qeyd etdiniz. Şəkil və səslə qeyd sabah yenə mümkün olacaq. Yeməkləri yenə də özünüz seçə bilərsiniz.",
    },
    read: {
      couldNotRead: "Bu şəkli oxuya bilmədik. Daha yaxşı işıqda yenidən cəhd edin və ya əvəzində yeməkləri seçin.",
      nothingFound: "Bu şəkildə yemək və ya içki tapmadıq.",
    },
  },
  home: {
    // NEEDS NATIVE REVIEW (batch 27, step 1).
    areasToAdd: {
      title: 'Sahə əlavə edin · {count} qalıb',
    },
    todayTitle: 'Bu gün',
    checkInLabel: 'Gündəlik qeyd',
    questions: '{count, plural, other {# sual}}',
    questionsLeft: '{count, plural, other {# sual qalıb}}',
    checkInDone: 'Tamamlandı',
    checkInRowA11yLabel: 'Gündəlik qeyd: {value}',
    checkInDoneA11yLabel: 'Gündəlik qeyd tamamlandı. Cavabları dəyişin',
    startCheckIn: 'Gündəlik qeydə başlayın',
    finishCheckIn: 'Gündəlik qeydi bitirin',
    doneMessage: 'Bu gün üçün hər şey tamamlandı. Sabah görüşərik.',
    greeting: {
      morning: 'Sabahınız xeyir',
      afternoon: 'Gününüz xeyir',
      evening: 'Axşamınız xeyir',
      welcomeBack: 'Yenidən xoş gəlmisiniz',
    },
    offline: 'Oflayn · sonra yenilənəcək',
    score: {
      label: 'Balınız',
      outOf100: '100 baldan',
      ringTotal: '/ {total}',
      building: 'Balınız formalaşır · daha {missing, plural, other {# sahə}} əlavə edin',
      // Home's card: what can add areas, with no number to reach. `building` stays for the weekly review and Why your
      // score moved. NEEDS NATIVE REVIEW: Seima's draft (25 Dec 2026).
      buildingHome: 'Balınız formalaşır · gündəlik qeydləriniz və həftəlik icmalınızla sahələr əlavə oluna bilər',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      buildingMeasured: 'Balınız formalaşır · Ölçülən sahələr: {count}/{total}',
      baseline: 'İlk həftə · gün {day}/{total}',
      waiting: {
        sat: 'İlk müqayisə şənbə günü, icmaldan sonra',
        sun: 'İlk müqayisə bazar günü, icmaldan sonra',
        mon: 'İlk müqayisə bazar ertəsi, icmaldan sonra',
      },
      updated: 'Hesablama qaydası yeniləndi',
      seeWhatChanged: 'Nə dəyişdiyinə baxın',
      trendUp: 'Keçən həftədən {count}\u00A0bal\u00A0çox',
      trendSame: 'Keçən həftə ilə eyni',
      trendDown: 'Keçən həftədən {count}\u00A0bal\u00A0az',
      seeWhy: 'Səbəbinə baxın',
      off: 'Balınız söndürülüb · Açın',
      // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "Your score is temporarily
      // stopped · See the reason"
      paused: 'Balınız müvəqqəti dayandırılıb · Səbəbinə baxın',
      areas: 'Sahələr: {count}/{total} · Necə işləyir',
      howItWorks: 'Necə işləyir',
      loadingA11yLabel: 'Balınız yüklənir',
      a11y: {
        number: 'Balınız: 100-dən {score}.',
        baseline: 'İlk həftə, gün {day}, cəmi {total}.',
        waiting: {
          sat: 'İlk müqayisə şənbə günü, icmaldan sonra.',
          sun: 'İlk müqayisə bazar günü, icmaldan sonra.',
          mon: 'İlk müqayisə bazar ertəsi, icmaldan sonra.',
        },
        updated: 'Hesablama qaydası yeniləndi.',
        trendUp: 'Keçən həftədən {count} bal çox.',
        trendSame: 'Keçən həftə ilə eyni.',
        trendDown: 'Keçən həftədən {count} bal az.',
        areas: 'Ölçülən sahələr: {count}, cəmi {total}.',
        building:
          'Balınız hələ göstərilmir. Ölçülən sahələr: {count}, cəmi {total}. Balınızı görmək üçün daha {missing, plural, other {# sahə}} əlavə edin.',
        // NEEDS NATIVE REVIEW: Seima's draft (25 Dec 2026). `buildingHomeNone` (0 areas): the same without the count sentence.
        buildingHome:
          'Balınız hələ göstərilmir. Ölçülən sahələr: {count}, cəmi {total}. Gündəlik qeydləriniz və həftəlik icmalınızla sahələr əlavə oluna bilər.',
        buildingHomeNone: 'Balınız hələ göstərilmir. Gündəlik qeydləriniz və həftəlik icmalınızla sahələr əlavə oluna bilər.',
        // NEEDS NATIVE REVIEW (batch 27, step 1).
        buildingMeasured: 'Balınız hələ göstərilmir. Ölçülən sahələr: {count}, cəmi {total}.',
        buildingMeasuredNone: 'Balınız hələ göstərilmir.',
        off: 'Balınız söndürülüb. Açın',
        // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "Your score is
        // temporarily stopped. See the reason"
        paused: 'Balınız müvəqqəti dayandırılıb. Səbəbinə baxın',
      },
    },
    review: {
      card: 'Həftəlik icmalınız hazırdır · təxminən 1 dəqiqə',
      a11yLabel: 'Həftəlik icmalınız hazırdır, təxminən 1 dəqiqə',
      finish: 'Həftəlik icmalı bitirin',
    },
    sleepLabel: 'Yuxu',
    sleepValue: '{hours}\u00A0saat {minutes}\u00A0dəq',
    sleepConfirm: 'Gündəlik qeyddə təsdiqləyin',
    stepsLabel: 'Addımlar',
    stepsValue: '{steps} / {goal}',
    stepsNotInYet: 'Hələ gəlməyib',
    stepsNoData: 'Addım məlumatı yoxdur',
    checkSettings: 'Ayarları yoxlayın',
    rowA11yLabel: '{label}: {value}',
    // The badges (home-and-pillars.md, "Extras: badges and the setting"). Meaning checked by Dr. Fatima, 2 Jan 2027, for team builds. NEEDS NATIVE REVIEW (batch 53).
    extras: {
      title: 'Son 7 günün xırda vərdişləri',
    },
    snapOrSay: 'Şəkil və ya səslə qeyd',
    focus: {
      title: 'Həftənin hədəfi · {area}',
      titleNone: 'Həftənin hədəfi',
      // `target` is a plural to match English; "Gün" for a 1-day focus, "Günlər" otherwise. Slash keeps endings
      // off the numbers (glossary rule 2). Seima, 1 Dec 2026.
      days: '{target, plural, one {Gün: {done}/#} other {Günlər: {done}/#}}',
      startsToday: '{target, plural, one {Gün: {done}/# · bu gün başlayır} other {Günlər: {done}/# · bu gün başlayır}}',
      reached: '{target, plural, one {Gün: {done}/# · bu həftəlik tamamlandı} other {Günlər: {done}/# · bu həftəlik tamamlandı}}',
      startsTomorrow: 'Sabah başlayır',
      pick: 'Bu həftə üçün kiçik bir addım seçin.',
      choose: 'Hədəf seçin',
      change: 'Hədəfi dəyişin',
      a11yLabel: 'Həftənin hədəfi: {area}. {progress}.',
    },
    // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW. No ending on {name}: "{name} sizə …" keeps it as the subject.
    family: {
      update: '{name} · {items}',
      cheer: '{name} sizə dəstək göndərdi: {cheer}',
      heart: '{name} sizə ürək göndərdi',
      seeBuddies: 'Sağlamlıq yoldaşlarınıza baxın',
      opensA11yHint: 'Yaxınlar bölməsini açır',
    },
    areas: {
      title: 'Sahələriniz',
      group: {
        physical: 'Fiziki sağlamlıq',
        dailyHabits: 'Gündəlik vərdişlər',
        mindPeople: 'Ruh halı və ünsiyyət',
      },
      levelA11yLabel: '{area}: {level}',
      notAddedA11yLabel: '{area}: hələ əlavə olunmayıb',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      notMeasuredA11yLabel: '{area}: hələ ölçülmür',
      // NEEDS NATIVE REVIEW (batch 37).
      notMeasuredNowA11yLabel: '{area}: ölçülmür',
      savedA11yLabel: '{area}: yadda saxlanılıb, hazırda balınızda nəzərə alınmır',
      quitPlan: 'Tərk etmə planı',
      quitPlanA11yLabel: '{area}. Tərk etmə planı',
      // Seima, 2 Dec 2026 (inventory 421; G53 ordinal pattern; the endings are allow-listed in checks/allowList.ts)
      quitPlanDay: 'Tərk etmə planı · {day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün',
      quitPlanDayA11yLabel: '{area}. Tərk etmə planı, {day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün',
    },
    notBuilt: {
      title: 'Bu hissə hələ hazır deyil',
      body: 'Sonrakı versiyada gələcək.',
    },
  },
  // NEEDS NATIVE REVIEW: weekly review drafts by Sulaman from Halimat's section 16 and Dr. Fatima's F4-F6 drafts.
  weeklyReview: {
    closeA11yLabel: 'İcmalı bağlayın',
    progressA11yLabel: 'Ekranlar: {done}/{total} hazırdır',
    loadError: 'Həftəlik icmal hazırda açılmır. Yenidən cəhd edin.',
    saveError: 'Son cavabınız yadda saxlanılmadı. Yenidən cəhd edin.',
    step: {
      time: 'Təxminən {minutes, plural, one {#\u00A0dəqiqə} other {#\u00A0dəqiqə}}',
      questions: 'Bu həftənin sualları · {current}/{total}',
      monthly: 'Aylıq suallar · {current}/{total}',
      quarterly: 'Hər 3 aydan bir · {current}/{total}',
      last: 'Son addım',
      short: '{current}/{total}',
    },
    week: {
      title: 'Həftəniz',
      firstWeek: 'İlk həftəniz · başlanğıc nöqtəniz',
      wentWell: 'Nə yaxşı alındı',
      quiet: 'Sakit həftə idi. Bu da olur.',
      insightTeaser: 'Plus ilə hər həftə burada şəxsi müşahidə görün',
      smokeFreeDays: 'Bu həftə tüstüsüz günlər: {count, plural, one {#} other {#}}',
      // Seima, 2 Dec 2026 (quit-plan 12.5, G108; needs native review)
      vapeFreeDays: 'Bu həftə elektron siqaretsiz günlər: {count, plural, one {#} other {#}}',
      // "or more": a day with exactly the goal counts (weeklyReview.ts)
      stepsDays: '7 gündən {count}\u00A0gün: {steps}\u00A0və ya daha\u00A0çox\u00A0addım',
      // G16 (RF-58): "spirtli içki", never "alkoqol"
      alcoholFreeDays: 'Bu həftə spirtli içkisiz günlər: {count, plural, one {#} other {#}}',
      vegetableDays: 'Tərəvəz yeyilən günlər: {count, plural, one {#} other {#}}',
      sleepNights: '7-9 saat yuxu olan gecələr: {count, plural, one {#} other {#}}',
      checkInDays: 'Gündəlik qeyd olan günlər: {count, plural, one {#} other {#}}',
    },
    typicalDay: {
      title: 'Adi gününüz',
      helper: 'Bu, düzgün suallar verməyimizə kömək edir. Balınızı dəyişmir.',
      sitting: 'Əsasən oturaraq',
      onFeet: 'Əsasən ayaq üstə və ya yeriyərək',
      physical: 'Ağır fiziki iş',
      shift: 'Növbəli və ya gecə işi',
      notWorking: 'Hazırda işləmirəm',
    },
    value: {
      days: '{count, plural, one {#\u00A0gün} other {#\u00A0gün}}',
      hours: '{count, plural, one {#\u00A0saat} other {#\u00A0saat}}',
      cigarettes: '{count, plural, one {#\u00A0siqaret} other {#\u00A0siqaret}}',
    },
    sameAsLastWeek: 'Keçən həftə ilə eyni · {value}',
    typeValueHint: 'Rəqəm yazın',
    stepperLabel: {
      socialDays: 'Səmimi söhbət olan günlər',
      strengthDays: 'Güc məşqi olan günlər',
      sittingHours: 'Gündə oturma saatları',
      tvHours: 'Gündə televizor və ya video saatları',
      cigarettes: 'Gündə siqaret sayı',
    },
    q: {
      conversationDays: 'Bu həftə neçə gün əziz bildiyiniz biri ilə səmimi söhbət etdiniz?',
      inPersonOrPhone: 'Əsasən üz-üzə, yoxsa telefonla və ya videoyla?',
      inPerson: 'Üz-üzə',
      halfAndHalf: 'Təxminən yarı-yarıya',
      byPhone: 'Telefonla və ya videoyla',
      strengthDays: 'Bu həftə neçə gün güc məşqi etdiniz?',
      strengthHelper: 'Məsələn, ağırlıqlar, rezin lentlər, şınaq və çömbəlmə kimi hərəkətlər və ya ağır bağ işləri (məsələn, torpaq qazmaq).',
      sittingHours: 'Bu həftə adi bir gündə, işdə keçən vaxt hesaba alınmadan, neçə saat oturdunuz?',
      sittingHoursAll: 'Bu həftə adi bir gündə neçə saat oturdunuz?',
      sittingHelper: 'Evdə, maşında və nəqliyyatda keçən vaxtı da daxil edin.',
      screenHours: 'Bəs gündə neçə saat televizor və ya video?',
      cigarettes: 'Bu həftə gündə təxminən neçə siqaret?',
      quitOffer: 'Keçən dəfədən az siqaret. Tərgitmə planı kömək edərmi?',
      quitOfferZero: 'Bu həftə siqaret yoxdur. Tüstüsüz qalmaq üçün tərgitmə planı kömək edərmi?',
      quitOfferOpen: 'Tərgitmə planına baxın',
      missedDays: 'Bu həftənin digər günlərini də doldurmaq istəyirsiniz?',
    },
    otherDays: {
      helper: 'Yalnız xatırlayırsınızsa. Boş qalan günlər balınızı azaltmır.',
      add: 'Əlavə edin',
      added: 'Əlavə edildi',
      rowAddA11yLabel: '{date}, qida və içki əlavə edin',
      rowAddedA11yLabel: '{date}, əlavə edildi',
      foodQuestion: 'O gün nə yediniz?',
      limitQuestion: 'O gün bunlardan hər hansı biri oldumu?',
      // G16 (RF-58), as `checkIn.drinks.titleYesterday` "Dünənki spirtli içkilər"
      drinksTitle: 'O günkü spirtli içkilər',
    },
    // NOT LICENSED TEXT: WHO-5 is off for Azerbaijani at launch (Dr. Fatima F1). These lines only keep the keys in
    // step; they must be replaced with the validated translation before weeklyReview.who5Enabled.az is turned on.
    who5: {
      instruction: 'Son iki həftədə özünüzü necə hiss etdiyinizə ən yaxın cavabı seçin.',
      timeFrame: 'Son iki həftədə',
      statement1: 'Özümü şən və əhvalı yaxşı hiss etmişəm',
      statement2: 'Özümü sakit və rahat hiss etmişəm',
      statement3: 'Özümü fəal və gümrah hiss etmişəm',
      statement4: 'Təravətli və dincəlmiş oyanmışam',
      statement5: 'Gündəlik həyatım məni maraqlandıran şeylərlə dolu olub',
      answer5: 'Həmişə',
      answer4: 'Çox vaxt',
      answer3: 'Vaxtın yarısından çoxu',
      answer2: 'Vaxtın yarısından azı',
      answer1: 'Bəzən',
      answer0: 'Heç vaxt',
    },
    weight: {
      title: 'Çəkiniz',
      unitKg: 'kq',
      unitLb: 'funt',
    },
    waist: {
      title: 'Bel ölçünüz',
      unitCm: 'sm',
      unitIn: 'düym',
    },
    quarterly: {
      intro: 'Hər 3 aydan bir verdiyimiz bir neçə sual.',
      purposeHelper: 'Bu sizə nə qədər uyğundur?',
      purpose1: 'Həyatımda aydın bir məqsəd hiss edirəm',
      purpose2: 'Əksər günlərdə mənim üçün mənalı olan işlər görürəm',
      purposeAnswer1: 'Elə də yox',
      purposeAnswer2: 'Bir az',
      purposeAnswer3: 'Əsasən',
      purposeAnswer4: 'Tamamilə',
      closePeople: 'Probleminiz olsa, neçə nəfərə arxalana bilərsiniz?',
      closePeople0: '0',
      closePeople1to2: '1 və ya 2',
      closePeople3to5: '3-dən 5-ə qədər',
      closePeople6plus: '6 və ya daha çox',
      groups: 'Mütəmadi toplaşan bir klubun, komandanın, könüllü qrupun, kursun və ya icmanın üzvüsünüzmü?',
    },
    focus: {
      title: 'Gələn həftənin hədəfi',
      ideasFor: '{area} üçün fikirlər',
      keep: 'Bu həftənin hədəfini saxlayın',
      otherArea: 'Başqa sahə seçin',
      save: 'Yadda saxlayın və bitirin',
      saveFocus: 'Yadda saxlayın',
      changeTitle: 'Bu həftənin hədəfini dəyişin',
      changeTitleNext: 'Gələn həftənin hədəfini dəyişin',
      changeHelper: 'Yeni hədəfiniz bu gün başlayır. Artıq sayılan günlər olduğu kimi qalır.',
      changeHelperTomorrow: 'Yeni hədəfiniz sabah başlayır.',
      savedToast: { sat: 'Həftə yadda saxlanıldı. Gələn şənbə görüşərik.', sun: 'Həftə yadda saxlanıldı. Gələn bazar günü görüşərik.', mon: 'Həftə yadda saxlanıldı. Gələn bazar ertəsi görüşərik.' },
    },
    areaPicker: {
      title: 'Sahə seçin',
      helper: 'Yalnız məlumatı olan sahələr göstərilir. Daha çoxunu Ana səhifədən əlavə edə bilərsiniz.',
    },
    edit: {
      open: 'Cavabları dəyişin',
      hint: { sat: 'Bunları şənbəyə qədər dəyişə bilərsiniz.', sun: 'Bunları bazar gününə qədər dəyişə bilərsiniz.', mon: 'Bunları bazar ertəsinə qədər dəyişə bilərsiniz.' },
    },
    thisWeek: 'Bu həftənin icmalı',
    continue: 'Davam edin',
    moreBelow: 'Aşağıda daha çox cavab var',
    answerA11yLabel: '{label}, {position}/{count}',
    catchUp: {
      tag: 'Həftəlik icmaldan · həftə: {date}',
      conversationDays: 'Keçən həftə neçə gün əziz bildiyiniz biri ilə səmimi söhbət etdiniz?',
      strengthDays: 'Keçən həftə neçə gün güc məşqi etdiniz?',
      sittingHours: 'Keçən həftə adi bir gündə, işdə keçən vaxt hesaba alınmadan, neçə saat oturdunuz?',
      screenHours: 'Bəs gündə neçə saat televizor və ya video?',
      cigarettes: 'Keçən həftə gündə təxminən neçə siqaret?',
    },
  },
  // Our three alcohol questions (2f, alcohol-questions.md). Meaning approved by Dr. Fatima, 27 Dec 2026.
  // NEEDS NATIVE REVIEW. Change step2-alcohol-strings.md first.
  alcoholQuestions: {
    intro: 'Bu cavablar balınızı dəyişmir. Onlar sizə uyğun olmaya biləcək təklifləri göstərməməyimizə kömək edir. İstənilən sualı keçə bilərsiniz.',
    chooseHigher: 'İki cavab arasında qalsanız, daha böyük olanı seçin.',
    days: { title: 'Adi bir həftədə neçə gün spirtli içki içirsiniz?' },
    usual: { title: 'Spirtli içki içdiyiniz gündə təxminən nə qədər içirsiniz?' },
    most: { title: 'Son 4 həftədə bir gündə ən çox nə qədər spirtli içki içmisiniz?' },
    answer: {
      lessThan1: '1 gündən az',
      none: 'İçməmişəm',
      upTo1: '1 içki və ya daha az',
      two: '2 içki',
      three: '3 içki',
      fourTo5: '4 və ya 5 içki',
      sixPlus: '6 içki və ya daha çox',
    },
  },
  // Seima's batch 8 rows 10-29 (applied 6 Dec 2026, RF-46). NEEDS NATIVE REVIEW; row 21 (`howSteps`) also needs Dr.
  // Fatima's AZ check. Button names in “…” (G109 still open: «…» or “…” changes everywhere at once).
  focusDetail: {
    doneToday: 'Bu gün etdim',
    doneYesterday: 'Dünən etdim',
    countedToday: 'Bu gün sayıldı',
    countedTodaySteps: 'Addımlarınıza görə bu gün sayıldı',
    countedYesterday: 'Dünən sayıldı',
    undo: 'Geri qaytarın',
    undoTodayA11y: 'Geri qaytarın: bu gün',
    undoYesterdayA11y: 'Geri qaytarın: dünən',
    announceCounted: 'Sayıldı. {progress}',
    // Batch 8 F3: "Sayılmadı" can read as "it failed to count", so this echoes the Undo link
    announceUndone: 'Geri qaytarıldı. {progress}',
    howTap: 'Etdiyiniz hər gün “Bu gün etdim” düyməsinə toxunun.',
    howSteps: '{steps} və ya daha çox addım atdığınız günlər öz-özünə sayılır. “Bu gün etdim” düyməsinə də toxuna bilərsiniz.',
    howOnce: 'Etdikdən sonra “Bu gün etdim” düyməsinə toxunun.',
    until: '{date} tarixinədək',
    daysCounted: 'Sayılan günlər: {days}',
    daySeparator: ', ',
    headerA11y: 'Həftənin hədəfi, {area}. {action}.',
    saveError: 'Yadda saxlamaq alınmadı. Yenidən cəhd edin.',
    loadError: 'Həftənin hədəfini açmaq alınmadı. Yenidən cəhd edin.',
    nextSavedToast: 'Gələn həftənin hədəfi: {action}',
    // RF-14: HW checked by Dr. Fatima 14 Dec (#325); NEEDS NATIVE REVIEW (batch 12 row 1). Seima, 14 Dec 2026, from her
    // signed English (rulings 5.5, 12 Dec): "If you drink every day, talk to a doctor before stopping or cutting down
    // suddenly, even for a day." Back-translation: "If you drink alcoholic drinks every day, talk to a doctor before
    // you stop or cut down drinking suddenly, even if only for one day." G16 "spirtli içki"; "həkimlə" (a doctor), not
    // "həkiminizlə". Then native review.
    alcoholCaution:
      'Hər gün spirtli içki içirsinizsə, içməyi birdən-birə, hətta bir günlüyə də olsa, dayandırmazdan və ya azaltmazdan əvvəl həkimlə danışın.',
  },
  // NEEDS NATIVE REVIEW: focus library drafts (Sulaman), batch 9 (RF-47). `activity.steps` and
  // `alcohol.oneMoreFreeDay` are Seima's batch 8 rows 35-36 (applied 6 Dec 2026; need Dr. Fatima's AZ check).
  focusIdea: {
    activity: {
      walkAfterDinner: 'Şam yeməyindən sonra 10 dəqiqəlik gəzinti',
      // "7.000" as `Intl.NumberFormat('az')` writes `{steps}` in `focusDetail.howSteps` (batch 8 F4, RF-59 still open)
      steps: 'Gündə 7.000 və ya daha çox addım',
      walkAfterLunch: 'Nahardan sonra 20 dəqiqə gəzinti',
      moveEveryHour: 'Hər saat bir neçə dəqiqə qalxıb hərəkət edin',
    },
    food: {
      vegetablesTwice: 'Gündə iki yeməkdə tərəvəz',
      fruitSnack: 'Şirniyyat əvəzinə meyvə',
      waterNotSugary: 'Şirin içki əvəzinə su və ya çay',
    },
    fitness: {
      strengthTwice: '2 gün güc məşqi',
      chairStands: 'Hər səhər stuldan 10 dəfə qalxıb oturun',
      gardening: '2 gün ağır bağ işi və ya torpaq qazmaq',
    },
    sleep: {
      sameBedtime: 'Hər gecə təxminən eyni vaxtda yatın',
      screensOff: 'Yatmazdan 30 dəqiqə əvvəl ekransız',
      morningLight: 'Səhər 10 dəqiqə açıq havada',
    },
    familyFriends: {
      callSomeone: 'Əziz bildiyiniz birinə zəng edin',
      meetSomeone: 'Bir dost və ya qohumla üz-üzə görüşün',
      trySomething: 'Bir klub, kurs və ya qrupu sınayın',
    },
    alcohol: {
      oneMoreFreeDay: 'Spirtli içkisiz bir gün',
      smallerGlass: 'Daha kiçik stəkan seçin',
      waterBetween: 'İçkilər arasında bir stəkan su',
    },
    body: {
      halfPlateVegetables: 'Boşqabınızın yarısını tərəvəzlə doldurun',
      eatSlowly: 'Ekransız, yavaş-yavaş yeyin',
      walkAfterMeal: 'Əsas yeməkdən sonra qısa gəzinti',
    },
    mood: {
      quietMinutes: 'Hər gün özünüz üçün beş sakit dəqiqə',
      outdoors: 'Hər gün bir az açıq havada vaxt',
      goodThing: 'Hər axşam bir yaxşı şeyi yazın',
    },
    purpose: {
      enjoyTime: 'Sevdiyiniz bir işə vaxt ayırın',
      helpSomeone: 'Kimə isə bir yaxşılıq edin',
      lookForward: 'Səbirsizliklə gözləyəcəyiniz bir şey planlaşdırın',
    },
    healthNumbers: {
      bloodPressure: 'Bu həftə bir dəfə qan təzyiqinizi ölçün',
      bookCheck: 'Həkim və ya tibb bacısı ilə yoxlamaya yazılın',
      writeDown: 'Son analiz nəticələrinizi yazın',
    },
    smokeFree: {
      // RF-112, Seima 18 Dec 2026: NEEDS NATIVE REVIEW. G56 "Çəkmək istəyəndə", word for word from batch 9 row 29;
      // not "Siqaret istəyi" (wrong for vapers, who see this idea; leaves out hookah, G11). Dr. Fatima, #405
      cravingPlan: 'Çəkmək istəyəndə nə edəcəyinizi əvvəlcədən planlaşdırın',
      // Seima's draft, 1 Dec 2026 (F8; needs native review). "tütün", not "siqaret" (G11: includes hookah)
      smokeFreeHome: 'Evdəkilərlə bayırda tütün çəkmək barədə danışın',
    },
  },
  // Areas to add (docs/localisation/step1-strings.md).
  // NEEDS NATIVE REVIEW (batch 27, step 1).
  areasToAdd: {
    title: 'Sahə əlavə edin',
    line: {
      healthNumbers: 'Son vaxtlarda ölçülmüş nəticəniz varsa: qan təzyiqi, qan şəkəri və ya xolesterin.',
      healthNumbersNoSugar: 'Son vaxtlarda ölçülmüş nəticəniz varsa: qan təzyiqi və ya xolesterin.',
    },
    fillingIn: 'Zamanla formalaşır',
    empty: 'Hazırda əlavə etməli bir şey yoxdur.',
    needValue: 'Əvvəlcə günlərin sayını seçin.',
  },
  // One height, weight or waist, wherever it is typed (Dr. Fatima's step 1 rulings, 3.1).
  // NEEDS NATIVE REVIEW (batch 27, step 1).
  valueCheck: {
    title: 'Bu düzdür?',
    body: 'Yazdığınız: {value}.',
    bodyHidden: 'Çəki rəqəmlərini gizlətməyi seçdiyiniz üçün rəqəm göstərilmir. Əmin deyilsinizsə, onu yenidən yazın.',
    confirm: 'Bəli, yadda saxlayın',
    change: 'Dəyişin',
    weightRefused: 'Bu rəqəm {unit} ilə göstərilən çəkiyə oxşamır. Rəqəmi və ölçü vahidini yoxlayın.',
    heightRefused: 'Bu rəqəm {unit} ilə göstərilən boya oxşamır. Rəqəmi və ölçü vahidini yoxlayın.',
    waistRefused: 'Bu rəqəm {unit} ilə göstərilən bel ölçüsünə oxşamır. Rəqəmi və ölçü vahidini yoxlayın.',
    yearRefused: 'Doğum ilini yoxlayın.',
  },
  // NEEDS NATIVE REVIEW (batch 27, step 1).
  ageCheck: {
    title: '18 yaşınız tamam olub?',
    adultsOnly: '{app} tətbiqi 18 yaşı tamam olanlar üçündür.',
  },
  // NEEDS NATIVE REVIEW (batch 27, step 1).
  profile: {
    needValue: 'Əvvəlcə rəqəmi yazın.',
    title: 'Şəxsi məlumatlar',
    rowEmptyA11y: '{label}, hələ əlavə olunmayıb',
    // The card of details found in the health app (docs/design/profile.md 10; batch 41).
    fromHealth: {
      title: 'Şəxsi məlumatlarda yadda saxlanılsın?',
      optional: 'Cavab vermək məcburi deyil.',
      replaces: 'Hazırda şəxsi məlumatlarda: {value}. Yadda saxlasanız, onun yerinə yenisi yazılacaq.',
      dontSave: 'Yadda saxlamayın',
      notSaved: 'Yadda saxlamamağı seçdiniz',
      buttonA11y: '{action}: {item}, {value}',
      wheelchairNo: 'Bu, şəxsi məlumatlarda yadda saxlanılana qədər Hərəkət sahəsi nəzərə alınmır.',
    },
    wheelchair: {
      // NEEDS NATIVE REVIEW (batch 37).
      row: 'Təkərli kreslo',
    },
    // Weights and waists (step 1, 1e-2). Seima, 26 Dec 2026, step1-strings.md rows 52 to 68 and 90. NEEDS NATIVE REVIEW (batch 27).
    hideWeightHelper: 'Çəkiniz və bel ölçünüz yenə də balınızda nəzərə alınır. Sadəcə rəqəmlər göstərilmir.',
    weights: {
      add: 'Çəki əlavə edin',
      fromSetup: 'Başlanğıcda əlavə olunub',
      deleteA11y: 'Silin: {value}, {date}',
      deleteHiddenA11y: 'Silin: çəki, {date}',
      deleteSetupA11y: 'Silin: {value}, başlanğıcda əlavə olunub',
      deleteSetupHiddenA11y: 'Silin: çəki, başlanğıcda əlavə olunub',
      deleteTitle: 'Bu çəki silinsin?',
      deleteBody: 'Balınız onsuz yenidən hesablanacaq.',
      // Step 2 (2i), signed: never the health app's name (rulings of 27 Dec 2026, section 5).
      fromHealthApp: 'Bu çəki başqa bir sağlamlıq tətbiqindən gəlib. Onu orada silsəniz, burada qala bilər. Onu burada da silə bilərsiniz.',
      deleteBodyHealthApp:
        'Bu çəki bütün telefonlarınızda bu tətbiqdən silinəcək. Gəldiyi sağlamlıq tətbiqindən isə silinmir. Bu tətbiq həmin günə aid çəkini bir daha köçürməyəcək, amma onu özünüz yaza bilərsiniz. Balınız silinən çəki olmadan yenidən hesablanacaq.',
      keep: 'Qalsın',
      delete: 'Silin',
      deleted: 'Çəki silindi.',
      deleteError: 'Silmək alınmadı. Yenidən cəhd edin.',
    },
    waists: {
      add: 'Bel ölçüsü əlavə edin',
      deleteHiddenA11y: 'Silin: bel ölçüsü, {date}',
      deleteTitle: 'Bu bel ölçüsü silinsin?',
      deleted: 'Bel ölçüsü silindi.',
    },
    tobacco: {
      row: 'Tütün və ya nikotin',
      planRunning: 'Tərk etmə planınız davam edir. Buradakı dəyişikliklər onu dayandırmır.',
      quitting: 'Nəyi tərk edirsiniz?',
      newDate: 'Tərk etmə tarixindən sonra yeni bir məhsuldan istifadə etməyə başlamısınızsa, tərk etmə planınızda yeni tarix seçə bilərsiniz.',
      needAnswer: 'Əvvəlcə hər suala cavab seçin.',
    },
  },
  // String inventory 7a (Seima's drafts, not native-approved).
  pillar: {
    detail: {
      nextStepTitle: 'Növbəti addımınız',
      notAddedYet: 'Hələ əlavə olunmayıb',
      addNow: 'İndi əlavə edin',
      addHelper: 'Əlavə etmədiyiniz sahələr balınızı aşağı salmır.',
      levelBuilding: 'Formalaşır · {progress}',
      progress:
        '{unit, select, days {{have}/{need}\u00A0gün} nights {{have}/{need}\u00A0gecə} taps {{have}/{need} əhval qeydi} weeks {{have}/{need}\u00A0həftə} other {{have}/{need}}}',
      buildingLine: 'Hələlik {progress}. Bu say {unit, select, other {{need}}} olanda, {area} sahəsi balınıza qoşulacaq.',
      buildingDoneToday: 'Bu gün başqa heç nə lazım deyil.',
      buildingAuto: 'Məlumatlar telefonunuzdan və ya ağıllı saatınızdan özü gəlir.',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      buildingWeekly: 'Həftəlik icmalda bu, hər həftə soruşulur.',
      gapExpired: 'Son dəfə əlavə olunub: {monthYear}. Yenisini əlavə edə bilərsiniz.',
      // NEEDS NATIVE REVIEW (batch 37).
      changeAnswer: 'Cavabı dəyişin',
      changeAnswerA11y: 'Cavabı dəyişin: {part}',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      savedNotMeasured: 'Yadda saxlanılıb, hazırda balınızda nəzərə alınmır',
      // NEEDS NATIVE REVIEW (batch 37). Flag HW.
      notMeasured: 'Ölçülmür',
      seeFocus: 'Həftənin hədəfinə baxın',
      // NEEDS NATIVE REVIEW (batch 33).
      allPoints: "Hazırda ölçülən hissələr üzrə {points} xalın hamısını toplamısınız.",
      nothingToChange: 'Hazırda burada dəyişməli bir şey yoxdur.',
      scoreOffTitle: 'Balınız söndürülüb',
      scoreOffBody: 'Bu sahənin səviyyəsini, xallarını və növbəti addımını görmək üçün balı açın.',
      scoreOffTurnOn: 'Açın',
      // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "Your score is temporarily
      // stopped"
      scorePausedTitle: 'Balınız müvəqqəti dayandırılıb',
      // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "When your score is turned
      // on again, you'll see your level, your points and your next step for this area."
      scorePausedBody: 'Balınız yenidən açılanda bu sahə üzrə səviyyənizi, xallarınızı və növbəti addımınızı görəcəksiniz.',
      // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "See the reason"
      scorePausedSeeWhy: 'Səbəbinə baxın',
      whatCounts: 'Nələr sayılır',
      addPart: 'Əlavə edin',
      addPartA11y: 'Əlavə edin: {part}',
      gapWeeklyReview: 'Həftəlik icmalda soruşulur',
      // NEEDS NATIVE REVIEW (batch 36).
      gapCheckIn: 'Gündəlik qeyddə soruşulur',
      gapDevice: 'Telefonunuzdan və ya ağıllı saatınızdan gəlir',
      gapHelper: 'Əlavə etmədiyiniz hissələr bu sahənin xalını aşağı salmır.',
      yourData: 'Məlumatlarınız',
      todaySoFar: 'Bu gün (indiyədək)',
      nothingA11y: 'qeyd yoxdur',
      dataRowA11y: '{date}, {value}.',
      pointsTitle: 'Xallar',
      points: '{max} xaldan {points}',
      // NEEDS NATIVE REVIEW (batch 33).
      pointsCounted: "Hazırda ölçülən hissələrə əsasən hesablanıb. Ölçülməyən hissələr bu sahənin xalını aşağı salmır.",
      partPoints: '{part}: {max} xaldan {points}',
      weight: '{area} sahəsi balınızı təşkil edən 100 xaldan ən çox {weight} xal verir.',
      notCounted: 'Hələ hesablanmır. Əlavə etmədiyiniz sahələr balınızı aşağı salmır.',
      source: 'Mənbə: {sources}',
      whyMatters: 'Bu niyə vacibdir',
      headerA11y: '{area}. {level}.',
      makeFocusA11y: 'Həftənin hədəfi olsun: {action}',
      focusSavedToast: 'Həftənin hədəfi: {action}',
      loadingA11y: 'Yüklənir: {area}',
      error: 'Bu sahəni açmaq alınmadı. Yenidən cəhd edin.',
    },
    source: {
      appleHealth: 'Apple Health',
      healthConnect: 'Health Connect',
      checkIns: 'gündəlik qeydləriniz',
      weeklyReview: 'həftəlik icmalınız',
      answers: 'cavablarınız',
      readings: 'əlavə etdiyiniz nəticələr',
    },
    changeFocus: {
      title: 'Həftənin hədəfini dəyişirsiniz?',
      body: 'Yeni hədəfiniz bu gün başlayır. Əvvəlki hədəf üzrə sayılan günlər qalır: {currentAction}.',
      confirm: 'Hədəfi dəyişin',
      keep: 'İndiki hədəf qalsın',
    },
    why: {
      title: '{area} sahəsi niyə vacibdir',
      sourcesTitle: 'Mənbələr',
    },
    activity: {
      add: 'Addımlar telefonunuzdan və ya ağıllı saatınızdan gəlir. Hələ heç bir məlumat gəlməyib.',
      data: 'Addımlar, son 7 gün',
      why: 'Gün ərzində daha çox hərəkət etmək, o cümlədən gəzmək, uzun və sağlam həyatla əlaqəlidir. Ən böyük fərq ilk bir neçə min addımdadır, sonra artım yavaşlayır, ona görə həddindən artıq çox addım lazım deyil.',
      steps: { name: 'Addımlar', status: 'Gündə orta hesabla {steps}\u00A0addım' },
      activeMinutes: {
        name: 'Aktiv dəqiqələr',
        help: 'Cəld yerişdən başlayaraq. Daha ağır məşq iki qat sayılır.',
        status: 'Son 7 gündə {minutes, plural, other {#\u00A0aktiv dəqiqə}}',
      },
      sitting: { name: 'İşdən kənar oturma vaxtı', status: 'Gündə təxminən {hours}\u00A0saat' },
      tv: { name: 'Televizor və videolar', status: 'Gündə təxminən {hours}\u00A0saat' },
      // NEEDS NATIVE REVIEW (batch 37). Flags HW, LEN, GL. "Yet" (hələ) stays, never "soon" (Dr. Fatima, 31 Dec 2026).
      whyGeneral: 'Gün ərzində daha çox hərəkət etmək uzun və sağlam həyatla əlaqəlidir.',
      addQuestion: 'Təkərli kreslodan istifadə barədə bir suala cavab verin.',
      wheelchair: {
        notMeasured: 'Tətbiq təkərli kreslodan istifadə edənlər üçün Hərəkət sahəsini hələ ölçə bilmir. Bu sahə 0 kimi hesablanmır. Bal üçün istənilən başqa 6 sahə kifayətdir.',
        line: 'Bu suala cavab verilənə qədər Hərəkət sahəsi nəzərə alınmır. Tətbiq bu sahəni sizin üçün ölçə bilib-bilməyəcəyini cavabınızdan öyrənir.',
        change: 'Cavabı dəyişin',
        changeA11y: 'Cavabı dəyişin: Təkərli kreslodan istifadə edirsiniz?',
      },
    },
    food: {
      add: 'Bugünkü gündəlik qeyddə yemək sualına cavab verin.',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      buildingLater: 'Yemək sualı saat {time} olanda yenidən görünəcək.',
      // NEEDS NATIVE REVIEW (batch 36). Flags HW, LEN.
      stillCounts: 'Yeməklə bağlı son cavablarınız hələ də nəzərə alınır: {date} tarixinədək, o gün də daxil olmaqla. Bir həftə ərzində 3\u00A0gün cavab verəndən sonra “Yemək” sahəsi yenilənəcək.',
      data: 'Yemək, son 7 gün',
      dataRow: '{good, plural, other {# faydalı qrup}} · {limit, plural, other {# azaltmağa dəyər qida}}',
      why: 'Daha çox tərəvəz, meyvə, tam taxıl, paxlalılar, qoz-fındıq və balıq yemək, emal olunmuş və çox duzlu yeməkləri isə azaltmaq uzun və sağlam həyatla əlaqəlidir. Biz kalori və ya porsiyanı yox, qida qruplarını sayırıq.',
      goodGroups: {
        name: 'Faydalı qida qrupları',
        help: 'Tərəvəz, meyvə, tam taxıl, paxlalılar, qoz-fındıq və tum, balıq, zeytun, raps və ya küncüt yağı',
        status: 'Gündə orta hesabla {avg} qrup, {days, plural, other {#\u00A0gün}} qeyd olunub',
      },
      limitFoods: {
        name: 'Azaltmağa dəyər qidalar',
        help: 'Kolbasa və sosiska, şirin içkilər, qızartma və fast-fud, şirniyyat və şirin xəmir, çox duzlu yeməklər',
        status: 'Gündə orta hesabla {avg} növ, {days, plural, other {#\u00A0gün}} qeyd olunub',
      },
    },
    alcohol: {
      add: 'Bugünkü gündəlik qeyddə spirtli içkilər sualına cavab verin.',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      buildingLater: 'Spirtli içkilər sualı saat {time} olanda yenidən görünəcək.',
      addQuestion: 'Spirtli içkilər barədə bir suala cavab verin.',
      updatesItself: 'Spirtli içki içdiyinizi bildirdiyiniz son gündəlik qeyddən 7 gün sonra bu sahə özü yenilənir.',
      data: 'Spirtli içkilər, son 7 gün',
      dataRow: '{count, plural, other {#\u00A0içki}}',
      why: 'Daha az spirtli içki uzun və sağlam həyatla əlaqəlidir. Heç içməmək bütün xalları verir.',
      pattern: {
        name: 'Son 7 gündə spirtli içkilər',
        status: '{drinks, plural, other {#\u00A0içki}}, {days, plural, other {#\u00A0gün}} cavablanıb',
        nonDrinker: 'Spirtli içki içmədiyinizi bildirmisiniz',
      },
    },
    sleep: {
      add: 'Dünən gecəki yuxunuzu bugünkü gündəlik qeyddə təsdiqləyin.',
      data: 'Yuxu, son 7 gecə',
      why: 'Müntəzəm vaxtlarda təxminən 7-8 saat yatmaq uzun və sağlam həyatla əlaqəlidir.',
      duration: { name: 'Yuxu müddəti', status: 'Son 7 gecədə hər gecə orta hesabla {duration}' },
      regularity: {
        name: 'Müntəzəm yuxu saatları',
        help: 'Təxminən eyni vaxtda yuxuya getmək və oyanmaq',
        status: 'Yuxu vaxtlarınız adətən təxminən {minutes} dəqiqə dəyişir',
        gap: 'Səhər gündəlik qeyddə yuxunuzu təsdiqləyəndə sayılır',
      },
      rested: {
        name: 'Dinclik hissi',
        help: 'Yuxu kartında istəyə görə seçilən üzlər',
        status: 'Son 7 gündə {count, plural, other {# cavab}}',
        gap: 'İstəyə bağlıdır. Yuxu kartında nə qədər dincəldiyinizi seçin.',
      },
    },
    mood: {
      add: 'Bugünkü gündəlik qeyddə özünüzü necə hiss etdiyinizi seçin.',
      why: 'Əksər günlərdə özünüzü yaxşı hiss etmək və özünüzə qayğı göstərməyin yollarını bilmək uzun və sağlam həyatla əlaqəlidir. Tətbiq heç vaxt əhvalınıza ad qoymur.',
      trend: { name: 'Əhval qeydləri', status: 'Son 30 gündə {count, plural, other {# qeyd}}' },
      who5: { name: 'Rifah halı sualları', help: 'Ayda bir dəfə, həftəlik icmalda 5 qısa ifadə' },
      practice: {
        name: 'Seçdiyiniz məşğələ',
        help: 'Sakit dəqiqələr, yoqa, açıq havada vaxt və ya seçdiyiniz başqa məşğələ',
        status: 'Son 4 həftədə həftədə orta hesabla {days}\u00A0gün',
      },
    },
    fitness: {
      add: 'Bu həftə neçə gün güc məşqi etdiyinizi bizə deyin.',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      countsFromReview: 'Cavabınız icmal gününüzdən etibarən nəzərə alınır. 2 ayrı həftə üzrə cavabınız olanda bu sahə ölçüləcək.',
      why: 'Yaxşı dözümlülük və müntəzəm güc məşqləri istənilən yaşda uzun və sağlam həyatla əlaqəlidir.',
      cardio: {
        name: 'Kardio dözümlülük',
        help: 'Bəzi ağıllı saatlar bunu ölçür (VO2 max)',
        gap: 'Bunu ölçən ağıllı saat lazımdır. Belə saatınız olmasa da, balınız aşağı düşmür.',
      },
      strength: { name: 'Güc məşqi olan günlər', status: 'Son 4 həftədə həftədə orta hesabla {avg}\u00A0gün' },
    },
    familyFriends: {
      add: 'Arxalana biləcəyiniz insanlar barədə bir suala cavab verin.',
      why: 'Əziz bildiyiniz insanlarla müntəzəm ünsiyyət uzun və sağlam həyatla əlaqəlidir.',
      socialDays: { name: 'Səmimi söhbət olan günlər', status: 'Son 4 həftədə həftədə orta hesabla {avg}\u00A0gün' },
      closePeople: { name: 'Arxalana biləcəyiniz insanlar', status: 'Cavabınız: {band}' },
      groups: { name: 'Müntəzəm toplaşan qrup', status: 'Cavabınız: {answer}' },
    },
    body: {
      add: 'Çəkinizi əlavə edin. Bir neçə saniyəlik işdir.',
      addWithHeight: 'Boyunuzu və çəkinizi əlavə edin.',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      addHeight: 'Boyunuzu əlavə edin.',
      why: 'Boyunuza nisbətdə bel ölçünüz və çəkiniz uzunmüddətli sağlamlıqla əlaqəlidir. 65 yaşdan etibarən aralıqlar daha genişdir.',
      pointsHidden: 'Çəki rəqəmlərini gizlətməyi seçdiyiniz üçün xallar göstərilmir.',
      // `status` and `statusWith`: NEEDS NATIVE REVIEW (batch 40).
      bmi: { name: 'Çəki və boy', status: '{value} · əlavə olunub: {date}', statusWith: '{value} · {detail}', statusHidden: 'Əlavə olunub: {date}' },
      waistToHeight: { name: 'Bel ölçüsü', help: 'Göbək səviyyəsində, belin ətrafından ölçülür' },
    },
    purpose: {
      add: '2 qısa suala cavab verin. Təxminən 30 saniyə.',
      why: 'Həyatda məqsəd hissi uzun və sağlam həyatla əlaqəlidir. Araşdırmalar hələ ilkin mərhələdədir, ona görə bu sahə 3 xaldır.',
      purpose: { name: 'Həyat məqsədi sualları', help: 'Hər 3 aydan bir, 2 qısa ifadə' },
    },
    smokeFree: {
      add: 'Tütün barədə bir suala cavab verin. Təxminən 10 saniyə.',
      startQuit: 'Tərk etmə planına başlayın',
      quitBody: 'Hazır olanda tərk etmə planı sizə gündən-günə kömək edəcək.',
      vapeQuit: 'Hazır olanda tərk etmə planı elektron siqaret üçün də işləyir.',
      // Meaning checked by Dr. Fatima 1 Jan 2027. NEEDS NATIVE REVIEW (batch 36). Flags HW, LEN.
      risesEachYear: 'Tərk etdikdən 1, 5 və 15 il keçəndə xallar artır. Tətbiq təxminən ildə bir dəfə bu barədə yenidən soruşur.',
      // Seima, 1 Dec 2026 (inventory 523; decision 54, F10; needs native review): "ertəsi günü" = the next day
      pointsFromQuit: 'Xallar tərk etmə tarixinizin ertəsi günü başlayır və sonrakı illərdə artır.',
      // Seima, 2 Dec 2026 (inventory 523a, 523b redone for the {time} change; HW signed EN; needs native review).
      // Area name G11 with a noun after it. No ending on {time}: "saat {time} olanda" (when it is {time}).
      quitDayOne: 'Tərk etmə planınızın 1-ci günü. Tütünsüz sahəsi üzrə xallarınız planın 2-ci günü, saat {time} olanda başlayır.',
      pointsStartTomorrow: 'Xallar tərk etmə planınızın 2-ci günü, saat {time} olanda başlayır.',
      // Seima, 2 Dec 2026 (quit-plan 12.1, inventory 520-522, 633-637; needs native review)
      openQuit: 'Tərk etmə planınızı açın',
      quitDate: 'Tərk etmə tarixiniz: {date}.',
      quitDay: 'Tərk etmə planınızın {day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} günü.',
      pointsPaused: 'Xallar hələlik fasilədədir. Bir neçə tütünsüz gündən sonra öz-özünə geri qayıdır.',
      pointsPausedVape:
        'Tütünsüz sahəsi üzrə xallarınız hələlik başlanğıc səviyyəsinə qayıdıb. Bir neçə elektron siqaretsiz gündən sonra öz-özünə yenə artır.',
      quitDayOneVape: 'Tərk etmə planınızın 1-ci günü. Tütünsüz sahəsi üzrə xallarınız planın 2-ci günü, saat {time} olanda artır.',
      pointsFromQuitVape: 'Tütünsüz sahəsi üzrə xallarınız tərk etmə tarixinizə qədər olduğu kimi qalır. Ertəsi gündən isə artır.',
      pointsUpTomorrowVape: 'Tütünsüz sahəsi üzrə xallarınız tərk etmə planınızın 2-ci günü, saat {time} olanda artır.',
      // RF-84: HW checked by Dr. Fatima 14 Dec (#331); NEEDS NATIVE REVIEW. Batch 13 row R1, word for word. Back-translation:
      // "Not smoking tobacco is one of the habits with the strongest link to a long and healthy life. Electronic
      // cigarettes are also taken into account here. When 1, 5 and 15 years have passed after quitting, the points go up."
      why: 'Tütün çəkməmək uzun və sağlam həyatla ən güclü əlaqəsi olan vərdişlərdən biridir. Burada elektron siqaret də nəzərə alınır. Tərk etdikdən 1, 5 və 15 il keçəndə xallar artır.',
      tobaccoStatus: {
        name: 'Tütün və nikotin',
        status: {
          never: 'Heç vaxt tütün və ya nikotin istifadə etməmisiniz',
          quit: '{years, plural, other {# il}} əvvəl tərk etmisiniz',
          quitUnderYear: 'Bir ildən az əvvəl tərk etmisiniz',
          vape: 'Yalnız elektron siqaret, tütün yox',
          current: 'Hazırda tütün çəkirsiniz',
        },
      },
      // Inventory 531-532 with the "Your answer:" prefix of row 479 (F8). Confirmed by Seima, 1 Dec 2026; needs native review
      home: {
        noOne: 'Cavabınız: evinizdə heç kim tütün çəkmir',
        someone: 'Cavabınız: evinizdə kimsə tütün çəkir',
      },
    },
    healthNumbers: {
      why: 'Qan təzyiqinizi, qan şəkərinizi və xolesterininizi bilmək sizə və həkiminizə sağlamlığınıza qayğı göstərməyə kömək edir. Tətbiq rəqəmləri heç vaxt qiymətləndirmir: onların həkiminizin dediyi aralıqda olub-olmadığını özünüz bildirirsiniz.',
      // NEEDS NATIVE REVIEW: `nameInSentence` is new for F7 (`healthNumbers.check.blocked`); the name in sentence form.
      bloodPressure: { name: 'Qan təzyiqi', nameInSentence: 'qan təzyiqi' },
      bloodSugar: { name: 'Qan şəkəri', nameInSentence: 'qan şəkəri' },
      cholesterol: { name: 'Xolesterin', nameInSentence: 'xolesterin' },
      measured: 'Ölçülüb: {date}',
      targetLine: 'Həkiminizin dediyi aralıqda: {answer}',
      // String inventory 268, Seima's draft (NEEDS NATIVE REVIEW; G60, no "norma").
      targetRange: 'Həkiminizin dediyi aralıqdadırmı?',
      askDoctor: 'Sizin üçün hansı aralığın uyğun olduğunu həkiminizdən soruşun.',
      addReading: 'Nəticə əlavə edin',
      addReadingA11y: 'Nəticə əlavə edin: {number}',
      addFirst: 'Qan təzyiqinizi əlavə edin. Aptekdə ölçdürmək təxminən 2 dəqiqə çəkir.',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      savedNotCounted: 'Nəticəniz yadda saxlanılıb. Hazırda balınızda nəzərə alınmır.',
      // The link under the readings (2c). NEEDS NATIVE REVIEW (batch 29).
      seeAll: 'Bütün nəticələrə baxın',
      // NEEDS NATIVE REVIEW (batch 33).
      addFromTest: "Bu yaxınlarda verdiyiniz analizdəki {number} göstəricisini əlavə edin.",
    },
  },
  scoreInfo: {
    title: 'Balınız necə hesablanır',
    measuredCount: 'Ölçülən sahələr: {count}/11.',
    measuredBuilding: 'Ölçülən sahələr: {count}/11. Balınızı görmək üçün daha {missing} sahə əlavə edin.',
    whatItIsTitle: 'Bal nədir',
    intro: 'Balınız uzun və sağlam həyatla əlaqəli 11 vərdiş sahəsini bir yerə toplayır. Hər sahənin xalları dərc olunmuş araşdırmalara əsaslanır.',
    whatItIsntTitle: 'Bal nə deyil',
    whatItIsnt:
      'Bu, vərdişlər balıdır, tibbi müayinə deyil. Heç bir diaqnoz qoymur və nə qədər yaşayacağınızı proqnozlaşdırmır. Sağlamlığınızla bağlı sualınız olsa, həkiminizlə danışın.',
    addsUpTitle: 'Bal necə toplanır',
    addsUpLine: 'Hər sahənin xalları (cəmi 100):',
    groupPoints: '{group} · {points}\u00A0xal',
    extras: 'Su və ya günəş kremi kimi xırda vərdişlər yalnız nişan qazandırır. Onlar heç vaxt xal artırmır və ya azaltmır.',
    missingTitle: 'Əlavə etmədiyiniz sahələr',
    measured: 'Əlavə etmədiyiniz sahələr balınızı aşağı salmır. Bal yalnız əlavə etdiyiniz sahələrə əsasən hesablanır.',
    minimum: 'Rəqəmi görmək üçün ən azı 6 sahə lazımdır.',
    levelsTitle: 'Səviyyələr',
    levelsLine: 'Ana səhifədə hər sahə xal əvəzinə bir sözlə göstərilir:',
    level: {
      gettingStarted: 'Başlanğıc · sahə xallarının 45 faizindən az',
      good: 'Yaxşı · 45-79 faiz',
      great: 'Əla · 80 faiz və daha çox',
      notAdded: '— · hələ əlavə olunmayıb',
    },
    evidenceTitle: 'Elmi əsas nə qədər güclüdür',
    evidenceIntro: 'Hər sahədə onu uzun və sağlam həyatla əlaqələndirən araşdırmaların nə qədər olduğu göstərilir. Bu, sizi yox, araşdırmaları təsvir edir.',
    evidence: {
      label: 'Elmi əsas: {level}',
      strong: 'güclü',
      moderate: 'orta səviyyəli',
      early: 'ilkin',
    },
    evidenceMeaning: {
      strong: 'Uzun illər aparılmış çoxlu böyük araşdırma eyni istiqaməti göstərir.',
      moderate: 'Böyük araşdırmalar eyni istiqaməti göstərir, amma bəzi suallar hələ açıqdır.',
      early: 'Hələlik araşdırmalar azdır, ona görə bu sahənin xalı da azdır.',
    },
    updatesTitle: 'Balınız nə vaxt dəyişir',
    updates:
      'Balınız tətbiqi açanda və nəsə əlavə edəndən sonra telefonunuzda hesablanır. İlk həftədə tətbiq adi vəziyyətinizi öyrənir. Bundan sonra bal son həftəlik icmal gününüzlə müqayisə olunur.',
    whatChanged: 'Bu həftə nə dəyişdi',
    methodLink: 'Tam metodika və mənbələr',
    version: 'Metodika versiyası: {version}',
    footer: 'Bu, vərdişlər balıdır, tibbi müayinə deyil.',
    areaRow: 'Ən çox {weight}\u00A0xal · Elmi əsas: {level}',
    areaRowA11y: '{area}. Ən çox {weight} xal. Elmi əsas: {level}.',
    fitnessComingSoon: 'Funksional test (2 xal): tezliklə',
    // Seima, 1 Dec 2026 (inventory 585; decision 54, F10; needs native review and Dr. Fatima's back-translation check):
    // 0 up to and including the quit day ("o gün də daxil olmaqla"), points from the next day ("ertəsi gündən").
    // Sentence 4 (EN sentence 3), Seima, 2 Dec 2026: "ən azı 3 günündə" keeps the ending off the number.
    smokeFreeQuit:
      'Tütün çəkənlər üçün bu sahə tərk etmə gününə qədər, o gün də daxil olmaqla, 0 xal verir. Ertəsi gündən etibarən xalların bir hissəsini verir. Tərk etmə tarixindən 1, 5 və 15 il keçəndə xal daha da artır. Son 7 günün ən azı 3 günündə tütün çəkildiyi qeyd olunsa, bu dəyişənə qədər sahə yenə 0 xal verir.',
    // What changed this week (pillar-detail 14.4): an area counted at the last weekly score and not counted now. Never
    // "dropped", "lost" or "expired".
    change: {
      // NEEDS NATIVE REVIEW: Seima's draft (19 Dec 2026, #424) of the English Dr. Fatima signed 19 Dec (string inventory row 575).
      // Health wording checked by Dr. Fatima 19 Dec 2026 (back-translation, #424).
      paused: '{area} sahəsi hazırda balınıza hesablanmır. Bu sahə üzrə təzə məlumat olanda yenidən hesablanacaq.',
      // The first sentence of the line above (Dr. Fatima, 27 Dec 2026). NEEDS NATIVE REVIEW with it.
      pausedHealthNumbers: '{area} sahəsi hazırda balınıza hesablanmır.',
      // NEEDS NATIVE REVIEW (batch 37). Flags HW, GL. The first sentence is the line above.
      pausedActivityQuestion: 'Hərəkət sahəsi hazırda balınıza hesablanmır. Bununla bağlı bir sual var.',
      answerQuestion: 'Suala cavab verin',
    },
  },
  // Seima, 2 Dec 2026 (quit-plan.md 12.2-12.4; inventory 638-659; needs native review). "Tərk etmə planı" (G53) for
  // everyone; "elektron siqaret" for vapes (onboarding term); "tütün", not "siqaret", for smokers (G11, includes
  // hookah). No ending on {date}: a colon or a noun goes before it.
  quitPlan: {
    title: 'Tərk etmə planınız',
    startsOn: 'Başlanğıc: {date}',
    dayHero: '{day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün',
    quitDateLine: 'Tərk etmə tarixi: {date}',
    freeDays:
      '{product, select, vape {İndiyədək elektron siqaretsiz günlər: {count, plural, one {#} other {#}}} other {İndiyədək tütünsüz günlər: {count, plural, one {#} other {#}}}}',
    freeDaysHelper: 'Gündəlik qeydlərinizə əsasən sayılır.',
    howTitle: 'Planınız necə işləyir',
    how: {
      checkIn:
        '{product, select, vape {Tərk etmə tarixinizdən etibarən gündəlik qeyddə bu sual olacaq: “Bu günü elektron siqaretsiz keçirdiniz?”} other {Tərk etmə tarixinizdən etibarən gündəlik qeyddə bu sual olacaq: “Bu günü tütünsüz keçirdiniz?”}}',
      everyDay: 'Gündəlik qeyddə bu sual hər gün olur. Cavab vermək bir neçə saniyə çəkir.',
      slips:
        '{product, select, vape {Bir az çəksəniz, “Bir az çəkdim” düyməsinə toxunun. Planınız davam edir və elektron siqaretsiz keçən hər gün yenə də sayılır.} other {Bir az çəksəniz, “Bir az çəkdim” düyməsinə toxunun. Planınız davam edir və tütünsüz keçən hər gün yenə də sayılır.}}',
    },
    // "nicotine replacement" as plain product types (patch, gum), never "əvəzedici terapiya" and never a brand
    support: 'Tərk etmək üçün kömək, o cümlədən nikotin plastırı və ya saqqızı barədə əczaçı və ya həkiminizlə danışın.',
    changeDate: 'Tərk etmə tarixini dəyişin',
    stopLink: 'Tərk etmə planını dayandırın',
    setup: {
      title: '{product, select, vape {Elektron siqareti nə vaxt tərk etmək istəyirsiniz?} other {Tütün çəkməyi nə vaxt tərk etmək istəyirsiniz?}}',
      helper: 'Özünüzə uyğun bir gün seçin. Sonra dəyişə bilərsiniz.',
      today: 'Bu gün',
      tomorrow: 'Sabah',
      anotherDay: 'Başqa gün',
      anotherDayHelper: 'Bu gündən etibarən 2 həftəyə qədər',
      datesA11y: 'Aşağıda {count, plural, one {# tarix} other {# tarix}} var',
      chooseFirst: 'Əvvəlcə bir gün seçin.',
      confirm: 'Tərk etmə tarixini təyin edin',
      savedToast: 'Tərk etmə planınız hazırdır.',
      saveError: 'Tərk etmə tarixi yadda saxlanılmadı. Yenidən cəhd edin.',
    },
    change: {
      title: 'Tərk etmə tarixinizi dəyişin',
      current: 'Hazırkı tərk etmə tarixiniz: {date}',
      restartNote:
        '{product, select, vape {Günlərin sayı yeni tarixdən yenidən başlayır. İndiyədək elektron siqaretsiz keçən günləriniz gündəlik qeydlərinizdə qalır.} other {Günlərin sayı yeni tarixdən yenidən başlayır. İndiyədək tütünsüz keçən günləriniz gündəlik qeydlərinizdə qalır.}}',
      pointsRestart:
        '{product, select, vape {Tütünsüz sahəsi üzrə xallarınız başlanğıc səviyyəsinə qayıdır və yeni tərk etmə tarixinizin ertəsi günündən yenidən artır.} other {Tütünsüz sahəsi üzrə xallar yeni tərk etmə tarixinizin ertəsi günü yenidən başlayır.}}',
      confirm: 'Yeni tarixi yadda saxlayın',
      savedToast: 'Tərk etmə tarixi dəyişdirildi.',
    },
    stop: {
      title: 'Tərk etmə planınız dayandırılsın?',
      body: '{product, select, vape {Tərk etmə tarixiniz silinəcək və gündəlik elektron siqaret sualı artıq verilməyəcək. İstədiyiniz vaxt yeni plana başlaya bilərsiniz.} other {Tərk etmə tarixiniz silinəcək və gündəlik Tütünsüz sualı artıq verilməyəcək. İstədiyiniz vaxt yeni plana başlaya bilərsiniz.}}',
      confirm: 'Planı dayandırın',
      keep: 'Plan qalsın',
      question: '{product, select, vape {Hazırda elektron siqaretsiz və tütünsüz yaşayırsınız?} other {Hazırda tütünsüz yaşayırsınız?}}',
      yes: 'Bəli, tərk etmə tarixim qalsın',
      yesHelper: 'Gündəlik sual artıq verilməyəcək. Tərk etmə tarixiniz dəyişmir: {date}.',
      no: 'Xeyr, hələlik yox',
      noHelper: 'Tərk etmə tarixiniz silinəcək. İstədiyiniz vaxt yeni plana başlaya bilərsiniz.',
      toast: 'Tərk etmə planı dayandırıldı.',
      keptToast: 'Tərk etmə tarixiniz saxlanıldı.',
    },
  },
  // Progress (home-and-pillars, Progress tab; string inventory 270-275). `moved.newArea` is also a line of How your
  // score works, What changed this week (pillar-detail 14.4), and of the weekly review's step 1.
  progress: {
    history: {
      // NEEDS NATIVE REVIEW: Seima's drafts, 2 Jan 2027. Meaning checked by Dr. Fatima the same day (back-translation).
      title: 'Balınızın tarixçəsi',
      range: 'Son 8 həftə, 100 ballıq şkala üzrə',
      notYet: 'İki həftənin balı olanda balınızın tarixçəsi burada görünəcək.',
      a11y: 'Balınızın tarixçəsi, 100 ballıq şkala üzrə. İlk bal, {firstDate}: {first}. Son bal, {lastDate}: {last}. Bütün həftələr aşağıdakı siyahıdadır.',
    },
    past: {
      // Needs native review (batch 26).
      title: "Əvvəlki həftələr",
      noScore: "Həmin həftə üçün bal yoxdur",
      loadError: "Əvvəlki həftələri yükləmək mümkün olmadı.",
    },
    week: {
      // NEEDS NATIVE REVIEW: Seima's drafts, 2 Jan 2027. Meaning checked by Dr. Fatima the same day (back-translation).
      noScoreWhy: 'Həftənin balı üçün həftəlik icmal günündə tətbiqi açmaq və ən azı 6 sahənin ölçülməsi lazımdır.',
      focus: 'Hədəf · {area}',
      notMeasured: '“—” o deməkdir ki, sahə ölçülməyib. Bu, 0 kimi hesablanmır.',
      notMeasuredA11y: 'Ölçülməyən sahələr 0 kimi hesablanmır.',
    },
    moved: {
      // NEEDS NATIVE REVIEW: Seima's drafts (20 Dec 2026, #425) of the English Dr. Fatima signed on #425 (string inventory
      // rows 271, 272, 272a-272i; why-score-moved 8 and 10). Score points are "bal" (G02, G08), never "xal" (G03, area
      // detail only). "çox" / "az" as Home's `home.score.trend*`. "Review day" = "həftəlik icmal günü" (G40); `{date}` is
      // in brackets so the formatted date never takes a suffix. `\u00A0` before `{score}`: a no-break space (layout only).
      title: 'Balınız niyə dəyişdi',
      now: 'Hazırkı balınız:\u00A0{score}',
      then: 'Həftəlik icmal günü ({date}):\u00A0{score}',
      summaryA11y: 'Hazırkı balınız: {now}. Həftəlik icmal günü, {date}: {then}. {trend}',
      biggestTitle: 'Dəyişən sahələr',
      higher: '{area} · {count}\u00A0bal\u00A0çox',
      lower: '{area} · {count}\u00A0bal\u00A0az',
      higherA11y: '{area}, {count, plural, other {# bal}} çox.',
      lowerA11y: '{area}, {count, plural, other {# bal}} az.',
      pointsNote: 'Dəyişiklik 100 ballıq balınız üzrə, həftəlik icmal gününüzlə müqayisədə göstərilir.',
      // NEEDS NATIVE REVIEW. Health wording checked by Dr. Fatima 20 Dec 2026 (back-translation, #425).
      // Back-translation: "No area changed by a whole point. Small changes together made this difference."
      small: 'Heç bir sahə tam bir bal dəyişməyib. Kiçik dəyişikliklər birlikdə bu fərqi yaradıb.',
      notYet: 'İlk həftəlik icmalınızdan sonra balınızın niyə dəyişdiyini burada görəcəksiniz.',
      noNumber: 'Balınız rəqəmlə göstəriləndə onun niyə dəyişdiyini burada görəcəksiniz.',
      // NEEDS NATIVE REVIEW: Seima's draft (19 Dec 2026, #424) of the English Dr. Fatima signed 19 Dec (string inventory row 273).
      // Health wording checked by Dr. Fatima 19 Dec 2026 (back-translation, #424).
      newArea: '{area} sahəsi artıq balınıza hesablanır.',
    },
  },
  help: {
    link: 'Kömək lazımdır?',
    title: 'Bununla tək üzləşməli deyilsiniz',
    // new (need-help.md 4.3, 7.1): the automatic sheet only. EN approved by Dr. Fatima 29 Nov; this text is the 7.1 draft, for Seima and the native reviewers
    auto: {
      line: 'Özünüzü indi çox çətin hiss edirsinizsə, kiminləsə danışa bilərsiniz. Qeydiniz yerindədir, istədiyiniz vaxt ona qayıda bilərsiniz.',
      back: 'Qeydə qayıdın',
      // RF-07 (Seima, 6 Dec 2026): EN signed by Dr. Fatima (review-sprint-rulings 1). Word for word `line` and `back`
      // above with "Qeydiniz" → "Cavabınız" and "Qeydə" → "Cavaba" (need-help 4.3.1). Batch 8 rows 6-9 propose a new
      // opening and "your" for both pairs (A1, A2); that changes line, back, lineAnswer and backAnswer together, after
      // Dr. Fatima's AZ check. NEEDS Dr. Fatima's HW check and native review.
      lineAnswer: 'Özünüzü indi çox çətin hiss edirsinizsə, kiminləsə danışa bilərsiniz. Cavabınız yerindədir, istədiyiniz vaxt ona qayıda bilərsiniz.',
      backAnswer: 'Cavaba qayıdın',
    },
    emergency: {
      text: 'Təhlükə altındasınızsa, {number} nömrəsinə zəng edin.',
      button: 'Zəng edin: {number}',
      police: 'Zəng edin: {number} (polis)',
      // RF-55 follow-up (Seima, 18 Dec): EN signed by Dr. Fatima 18 Dec. Plain label, not a button; screen readers read
      // "Polis: 1 1 0". NEEDS NATIVE REVIEW
      policeLabel: 'Polis: {number}',
    },
    lines: {
      heading: 'Kiminləsə danışın',
    },
    card: {
      call: 'Zəng edin',
      text: 'Mesaj yazın',
      chat: 'Onlayn yazın',
      callA11yLabel: 'Zəng edin: {name}',
      textA11yLabel: 'Mesaj yazın: {name}',
      chatA11yLabel: 'Onlayn yazın: {name}',
      open24: '24 saat açıqdır',
      hours: '{opens}–{closes}',
      reopens: 'Yenidən açılır: {time}',
      // NEEDS NATIVE REVIEW (Sulaman's draft; no ending on the placeholder or on the number)
      openUntil: 'Açıqdır, bağlanma vaxtı: {time}',
      // NEEDS NATIVE REVIEW
      openLongerOn10th: 'Hər ayın onuncu günü daha uzun açıqdır',
      language: '{language} dilində',
      charges: 'Zəng ödənişlidir',
      free: 'Zəng pulsuzdur',
    },
    trust: {
      heading: 'Etibar etdiyiniz biri ilə danışın',
      button: 'Etibar etdiyiniz birinə yazın',
      message: 'Vaxtınız olanda mənə zəng edə bilərsiniz?',
      // Seima, 22 Dec 2026; checked by Dr. Fatima the same day; needs native review.
      messagesNotOpened: 'Mesaj tətbiqi açılmadı. Etibar etdiyiniz birinə zəng edə və ya başqa mesajlaşma tətbiqindən yaza bilərsiniz.',
    },
    footer: '{app} tətbiqi tibbi və ya təcili yardım xidməti deyil.',
    fallback: {
      text: 'Yerli təcili yardım nömrəsinə zəng edin.',
      usually112: 'Bir çox ölkədə bu, {number} nömrəsidir.',
      directory: 'Ölkənizdə dəstək xətti tapın',
      directoryNote: 'findahelpline.com saytı brauzerdə açılacaq.',
    },
    noCalls: {
      text: 'Bu cihazdan zəng etmək olmur. Başqa telefondan zəng edə bilərsiniz.',
      // RF-55 (Seima, 17 Dec): EN signed by Dr. Fatima 17 Dec. `copy` is the 7.1 draft, Siz imperative like "Zəng edin";
      // screen readers read it as "Nömrəni kopyalayın, {name}, {digits}". NEEDS NATIVE REVIEW
      copy: 'Nömrəni kopyalayın',
      copied: 'Nömrə kopyalandı',
    },
    chat: {
      offline: 'İnternet lazımdır',
    },
    country: {
      change: 'Ölkəni dəyişin',
      title: 'Ölkə seçin',
      other: 'Başqa ölkə',
      useRegion: 'Telefonun region ayarından istifadə edin ({country})',
      useRegionUnknown: 'Telefonun region ayarından istifadə edin',
      // Seima, 3 Dec: matches the final English; NEEDS NATIVE REVIEW (batch 7)
      otherShowing: 'Başqa ölkə seçdiyiniz üçün bu səhifədə ümumi kömək göstərilir.',
      name: {
        az: 'Azərbaycan',
        jp: 'Yaponiya',
        us: 'Amerika Birləşmiş Ştatları',
        gb: 'Böyük Britaniya',
        ie: 'İrlandiya',
        ca: 'Kanada',
        au: 'Avstraliya',
        in: 'Hindistan',
      },
    },
    languageName: {
      en: 'ingilis',
      ja: 'yapon',
    },
    debug: {
      notVerified: 'Dəstək xətləri siyahısı yoxlanılmayıb. Yalnız test versiyası.',
    },
  },
  onboarding: {
    progress: 'Addım {step}/{total}',
    progressA11yLabel: 'Addım {step}, cəmi {total}',
    // MOB-006 (Seima, 31 Dec 2026; batch 38 rows 7-8). NEEDS NATIVE REVIEW.
    storageError: {
      title: 'Bu telefonda saxlanılanları hazırda açmaq mümkün deyil',
      body: 'Yenidən cəhd edin və ya tətbiqi bağlayıb yenidən açın. Kömək etməsə, telefonda boş yer olub-olmadığını yoxlayın. Tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər.',
    },
    saveError: 'Son cavabınız yadda saxlanılmadı. Yenidən cəhd edin.',
    welcome: {
      title: 'Uzun və sağlam həyatla əlaqəli vərdişlər',
      body: 'Araşdırmaların uzun və sağlam həyatla əlaqələndirdiyi vərdişlər üçün 0-dan 100-ə qədər bir bal və hər həftə kiçik bir addım.',
      signInLink: 'Artıq hesabım var',
    },
    why: {
      question: 'Sağlam qalmaq sizin üçün nəyə görə vacibdir?',
      grandchildren: 'Nəvələrimin böyüdüyünü görmək',
      independent: 'Müstəqil qalmaq',
      travel: 'Səyahət etmək',
      energy: 'Daha çox enerji',
      family: 'Ailəmə dayaq olmaq',
      other: 'Başqa bir şey',
      otherInputLabel: 'Səbəbiniz',
      // RF-210, NEEDS NATIVE REVIEW: row 104.
      otherInputHelper: 'Yalnız bu telefonda saxlanılır.',
    },
    mainFocus: {
      title: 'Ən çox nəyi yaxşılaşdırmaq istərdiniz?',
      energy: 'Daha çox enerji',
      sleep: 'Daha yaxşı yuxu',
      stress: 'Daha az stress',
      fitness: 'Dözümlülük və güc',
      eating: 'Sağlam qidalanma',
      quitSmoking: 'Siqareti tərk etmək',
      drinkLess: 'Daha az spirtli içki',
      notSure: 'Hələ bilmirəm',
    },
    consent: {
      title: 'Sağlamlıq məlumatlarınız sizə məxsusdur',
      pointUse: 'Bu məlumatlardan yalnız balınızı hesablamaq və sizə təkliflər hazırlamaq üçün istifadə edirik.',
      pointAds: 'Məlumatlarınızı heç vaxt reklam üçün istifadə etmirik və satmırıq.',
      pointDelete: 'İstənilən vaxt hər şeyi silə bilərsiniz.',
      // LEGAL: placeholder wording for every market until counsel gives the Azerbaijani text (G01: no suffix on the brand).
      checkbox: {
        default: 'Balımı hesablamaq üçün {app} tətbiqinin sağlamlıq məlumatlarımı emal etməsinə razıyam.',
        eu: 'Balımı hesablamaq üçün {app} tətbiqinin sağlamlıq məlumatlarımı emal etməsinə razıyam.',
        jp: 'Balımı hesablamaq üçün {app} tətbiqinin sağlamlıq məlumatlarımı emal etməsinə razıyam.',
        az: 'Balımı hesablamaq üçün {app} tətbiqinin sağlamlıq məlumatlarımı emal etməsinə razıyam.',
      },
      // LEGAL
      details: {
        what: 'Nədən istifadə edirik: bu tətbiqdə verdiyiniz cavablar və oxumağa icazə verdiyiniz sağlamlıq məlumatları.',
        where: 'Harada saxlanılır: bu telefonda, şifrələnmiş şəkildə. Hesabınıza daxil olana qədər heç nə telefondan çıxmır. Yalnız nasazlıq hesabatları istisnadır, əgər onların göndərilməsini açsanız.',
        howLong: 'Nə qədər: siz silənə qədər.',
        rights: 'Seçim sizindir: Profil bölməsində istənilən vaxt bunu söndürə, məlumatlarınızı ixrac edə və ya silə bilərsiniz.',
      },
      connectAppleHealth: 'Apple Health ilə əlaqələndirin',
      connectHealthConnect: 'Health Connect ilə əlaqələndirin',
      installHealthConnect: 'Addımlarınızın avtomatik əlavə olunması üçün Health Connect tətbiqini quraşdırın',
      installBody: 'Bu, Google tərəfindən hazırlanmış pulsuz tətbiqdir. Quraşdırdıqdan sonra bura qayıdın, onu birlikdə qoşacağıq.',
      openPlayStore: 'Google Play mağazasını açın',
      permissionDenied: 'Eybi yoxdur. Məlumatları özünüz əlavə edə, sonra isə Profil bölməsində qoşa bilərsiniz.',
      // NEEDS NATIVE REVIEW: RF-102, Seima's draft (17 Dec 2026) of the English Dr. Fatima signed 13 Dec; Dr. Fatima checked 17 Dec, #362
      // (native review batch 14 row 1). "Eybi yoxdur" as `permissionDenied`; no "hələ" or
      // "sonra" (her ruling: nothing that assumes later agreement).
      noConsent:
        'Eybi yoxdur. Sağlamlıq tətbiqinizdəki məlumatları oxumayacağıq və balınızı hesablamayacağıq. Əlavə etdiyiniz gündəlik qeydlər yalnız bu telefonda qalır. Bunu istənilən vaxt Profil bölməsində dəyişə bilərsiniz.',
      tickBoxError: 'Sağlamlıq məlumatlarını qoşmaq üçün xanaya işarə qoyun.',
      // NEEDS NATIVE REVIEW: RF-102, Seima's draft (17 Dec 2026); Dr. Fatima checked 17 Dec, #362 (batch 14 row 2).
      // "Razılıq" from the same root as the checkbox's "razıyam" (row 78) and `noConsentBody`'s "razılığınız".
      notNow: 'Razılıq vermədən davam edin',
      saveError: 'Seçiminiz yadda saxlanılmadı, buna görə heç nə qoşulmadı. Yenidən cəhd edin.',
      unsupported: 'Bu telefon sağlamlıq məlumatlarını tətbiqlərlə paylaşa bilmir. Əvəzində məlumatları özünüz əlavə edə bilərsiniz.',
    },
    profile: {
      title: 'Məlumatlarınızı yoxlayın',
      note: 'Bu məlumatlarla balınızı yaşınıza uyğun və ədalətli hesablayırıq.',
      // NEEDS NATIVE REVIEW: RF-248, Seima's draft (31 Dec 2026); Dr. Fatima approved the meaning for team builds the same day.
      noteWithoutAgreement:
        'Bu sualları keçə bilərsiniz. Sağlamlıq məlumatlarından istifadəni sonradan açsanız, cavablarınız balınızı ədalətli hesablamağımıza kömək edəcək.',
      birthYear: 'Doğum ili',
      sex: 'Cins',
      sexFemale: 'Qadın',
      sexMale: 'Kişi',
      sexNotSay: 'Demək istəmirəm',
      sexNotSayHint: 'Onda hesablamada orta dəyərlərdən istifadə edəcəyik.',
      height: 'Boy',
      heightValue: '{value}\u00A0sm',
      weight: 'Çəki',
      weightValue: '{value}\u00A0kq',
      // NEEDS NATIVE REVIEW (batch 37). "Təkərli kreslo" everywhere: "əlil arabası" labels the person (glossary).
      wheelchair: 'Təkərli kreslodan istifadə edirsiniz?',
      hideWeight: 'Çəki rəqəmlərini gizlətmək',
    },
    tobacco: {
      title: 'Tütün və ya nikotinli məhsullardan istifadə edirsiniz?',
      // NEEDS NATIVE REVIEW. HW, decision 35
      whyWeAskBody: 'Tütün və nikotinli məhsullardan istifadə etməmək uzun və sağlam həyatla əlaqəli vərdişlərdən biridir. Cavabınız "Tütünsüz" sahənizi müəyyən edir. Onu heç vaxt sağlamlıq yoldaşlarınızla və ya ailənizlə paylaşmırıq.',
      never: 'Heç vaxt',
      usedTo: 'Tərgitmişəm',
      whenStopped: 'Nə vaxt tərk etdiniz?',
      stoppedUnder1: '1 ildən az əvvəl',
      stopped1to5: '1-5 il əvvəl',
      stopped5to15: '5-15 il əvvəl',
      stoppedOver15: '15 ildən çox əvvəl',
      whichOnes: 'Nədən istifadə edirsiniz?',
      cigarettes: 'Siqaret',
      vape: 'Elektron siqaret',
      hookah: 'Qəlyan',
      heated: 'Qızdırılan tütün',
      cigarsPipe: 'Siqar və ya çubuq',
      howMany: 'Gündə təxminən neçə dəfə?',
      quitOffer: 'Sonra tərk etmə planını sınamaq istəyirsiniz? Kömək edə bilərik.',
      quitOfferYes: 'Bəli, sonra',
      quitOfferNo: 'Xeyr, sağ olun',
      smokeAtHome: 'Evinizin içində kimsə siqaret və ya qəlyan çəkir?',
    },
    alcohol: {
      title: 'Spirtli içki içirsiniz?',
      // NEEDS NATIVE REVIEW. HW, decision 35
      whyWeAskBody: 'Spirtli içkini az içmək və ya heç içməmək uzun və sağlam həyatla əlaqəli vərdişlərdən biridir. Cavabınız "Spirtli içkilər" sahənizi müəyyən edir. Onu heç vaxt sağlamlıq yoldaşlarınızla və ya ailənizlə paylaşmırıq.',
      noOrRarely: 'Xeyr və ya nadirən',
    },
    baseline: {
      title: '2 qısa sual',
      // NEEDS NATIVE REVIEW. HW, F4 wording (RF-12), the same as weekly review `quarterly.closePeople`. Never "böhran".
      closePeople: 'Probleminiz olsa, neçə nəfərə arxalana bilərsiniz?',
      strengthDays: 'Həftədə neçə gün güc məşqi edirsiniz?',
      range: '{from}-{to}',
      rangeA11yLabel: '{from} ilə {to} arası',
      orMore: '{count}+',
      orMoreA11yLabel: '{count} və ya daha çox',
    },
    checkIn: {
      faceA11yLabel: '{mood}, {position}, cəmi {total}',
    },
    firstScore: {
      loading: 'İlk balınız hesablanır…',
      label: 'İlk balınız',
      outOf100: '100 baldan',
      // NR: number suffixes (inventory row 121); this form avoids a suffix on the number
      areasLine: 'Ölçülən sahələr: {count}/{total}',
      expectation: 'Buradan başlayırsınız. Növbəti {days} gündə vərdişlərinizi daha yaxşı tanıyacağıq.',
      a11yLabel: 'İlk balınız: 100-dən {score}. Ölçülən sahələr: {count}, cəmi {total}.',
      buildingLine: 'Balınız formalaşır',
      buildingHint:
        'Balınızı görmək üçün daha {missing, plural, other {# sahə}} əlavə edin. Əlavə etmədiyiniz sahələr balınızı azaltmır.',
      buildingA11yLabel:
        'Bal hələ göstərilmir. Ölçülən sahələr: {count}, cəmi {total}. Balınızı görmək üçün daha {missing, plural, other {# sahə}} əlavə edin.',
      knownTitle: 'İndiyə qədər bildiklərimiz',
      knownLevel: '{area}: {level}',
      knownFromSteps: '{area}: addımlarınıza əsasən',
      firstStepTitle: 'Bu həftəki ilk addımınız',
      chooseLater: 'Sonra seçin',
      noConsentTitle: 'Balınızı görmək üçün sağlamlıq məlumatlarını açın',
      noConsentBody: 'Balınızı hesablamaq üçün sağlamlıq məlumatlarınızdan istifadəyə razılığınız lazımdır. Razılığınızı indi, ya da sonra Profil bölməsində verə bilərsiniz.',
      turnOnHealth: 'Sağlamlıq məlumatlarını açın',
    },
    rhythm: {
      title: 'Gündəlik ritminiz',
      checkInTime: 'Gündəlik qeydi nə vaxt etmək istərdiniz?',
      morning: 'Səhər ({time})',
      evening: 'Axşam ({time})',
      pickedTimeLabel: 'Gündəlik qeyd vaxtı',
      reviewDay: 'Həftəlik icmal hansı gün olsun?',
      lockApp: 'Tətbiqi Face ID, barmaq izi və ya PIN ilə kilidləyək?',
      // NEEDS NATIVE REVIEW: Seima's draft of the signed RF-10 English; Dr. Fatima checked it 12 Dec (#296); native review batch 10 row 6.
      notificationsPrimer:
        'Yalnız seçdiyiniz xatırlatmalar. Mətn neytral qalır, kilid ekranınızda şəxsi heç nə görünmür.',
    },
    save: {
      title: 'Balınızı yadda saxlayın',
      // NEEDS NATIVE REVIEW: step1-strings.md rows 91 to 93 (Seima); meaning checked by Dr. Fatima, 26 Dec 2026.
      body:
        'Balınızı və bir çox cavabınızı hesabınızda saxlamaq üçün daxil olun. Yeni telefonda hesabınıza daxil olanda onlar geri qayıdacaq. Bəzi cavablar yalnız bu telefonda qalır.',
      healthOff: {
        title: 'Hesab yaradın',
        body: 'Sağlamlıq məlumatlarından istifadə bağlıdır, ona görə hesabınıza daxil olsanız da, cavablarınız yalnız bu telefonda qalır.',
      },
      apple: 'Apple ilə davam edin',
      google: 'Google ilə davam edin',
      email: 'E-poçt ilə davam edin',
      // LEGAL
      storageNote: 'Məlumatlarınız Aİ-də şifrələnmiş şəkildə saxlanılır.',
      // NEEDS NATIVE REVIEW: Dr. Fatima's AZ from ruling 2.2 (RF-09), the Azerbaijan market only; awaiting her AZ/JA check (batch 10 row 7).
      storageNoteAz: 'Məlumatlarınız şifrələnmiş şəkildə saxlanılır.',
      finishError: 'Yadda saxlamağı başa çatdıra bilmədik. Cavablarınız bu telefondadır. Yenidən cəhd edin.',
      // A build without a server: no sign-in, and the information is only on this phone.
      // NEEDS NATIVE REVIEW: Seima's draft (25 Dec 2026).
      phoneOnly: {
        title: 'Məlumatlarınız bu telefondadır',
        body: 'Hesaba daxil olmaq hələ mümkün deyil. Məlumatlarınızın nüsxəsi bizdə yoxdur.',
        noRecovery: 'Tətbiqi telefondan silsəniz və ya bu telefonu itirsəniz, məlumatlarınızı sizin üçün geri qaytara bilməyəcəyik.',
      },
    },
    signIn: {
      title: 'Daxil olun',
      body: 'Mövcud hesabınıza daxil olun.',
      unavailable: 'Hesaba daxil olmaq hələ mümkün deyil. Geri qayıdın və bu telefonda başlamaq üçün «Davam edin» düyməsinə toxunun.',
    },
    // NEEDS NATIVE REVIEW: Gunduz's draft for the email code sign-in; Seima to check.
    emailSignIn: {
      emailLabel: 'E-poçt ünvanı',
      sendCode: 'Kodu göndərin',
      codeSent: 'Kodu {email} ünvanına göndərdik. Məktubdakı kodu buraya yazın.',
      codeLabel: 'E-poçtdakı kod',
      verify: 'Daxil olun',
      resend: 'Yeni kod göndərin',
      invalidEmail: 'E-poçt ünvanını yoxlayın və yenidən cəhd edin.',
      rateLimited: 'Çox sayda cəhd edildi. Bir neçə dəqiqə gözləyib yenidən cəhd edin.',
      sendFailed: 'Kodu göndərə bilmədik. İnternet bağlantınızı yoxlayın və yenidən cəhd edin.',
      invalidCode: 'Kod uyğun gəlmədi. Yoxlayın və ya yeni kod göndərin.',
      verifyFailed: 'Hesabınıza daxil olmaq alınmadı. İnternet bağlantınızı yoxlayın və yenidən cəhd edin.',
    },
  },
  // NEEDS NATIVE REVIEW: proposed by Sulaman for the developer-only screen; Seima to check.
  debugHealth: {
    title: 'Sağlamlıq məlumatlarının yoxlanışı',
    openLink: 'Sağlamlıq məlumatlarının yoxlanışı (test)',
    intro: 'Yalnız cihaz testləri üçündür. Xülasəni paylaşmasanız, sağlamlıq məlumatları bu telefonda qalır.',
    loading: 'Sağlamlıq məlumatları oxunur…',
    errorTitle: 'Sağlamlıq məlumatlarını oxumaq mümkün olmadı',
    errorBody: 'Yenidən cəhd edin. Xəta təkrarlansa, nə etdiyinizi ardıcıllıqla cihaz test vərəqində yazın.',
    buttons: {
      connect: 'Sağlamlıq məlumatlarını qoşun',
      install: 'Health Connect tətbiqini quraşdırın',
      openSettings: 'Ayarları açın',
      retry: 'Yenidən cəhd edin',
      reload: 'Yenidən oxuyun',
      share: 'Xülasəni paylaşın',
    },
    sections: {
      access: 'İcazələr',
      steps: 'Addımlar, son {days} gün',
      sleep: 'Yuxu, son {days} gecə',
      sources: 'Məlumat mənbələri',
      details: 'Təfərrüatlar',
    },
    state: {
      granted: 'Qoşulub',
      deniedOrUnknownIos: 'Qoşulmayıb və ya hələ heç nə qeyd olunmayıb',
      deniedOrUnknownAndroid: 'Qoşulmayıb',
      notInstalled: 'Health Connect tətbiqi quraşdırılmayıb',
      unsupported: 'Bu telefonda mövcud deyil',
    },
    hints: {
      settings: 'İcazələri telefonun ayarlarında dəyişə bilərsiniz.',
      iosPrivacy: 'iPhone icazənin bağlı olub-olmadığını tətbiqlərə bildirmir. Buna görə heç nə qeyd olunmayanda da bu yazı görünür.',
      install: 'Health Connect tətbiqini Google Play mağazasından quraşdırın, sonra bu ekrana qayıdın.',
    },
    access: {
      stepsAllowed: 'Addımlar: icazə verilib',
      stepsNotAllowed: 'Addımlar: icazə verilməyib',
      sleepAllowed: 'Yuxu: icazə verilib',
      sleepNotAllowed: 'Yuxu: icazə verilməyib',
    },
    coverage: {
      daysWithSteps: 'Addım qeyd olunan günlər: {count}/{total} ({percent}%)',
      daysAtLeast: '{threshold} və daha çox addım olan günlər: {count}/{total} ({percent}%)',
      nightsWithSleep: 'Yuxu qeyd olunan gecələr: {count}/{total} ({percent}%)',
    },
    day: {
      steps: '{date}: {steps, plural, other {# addım}}',
      nothing: '{date}: heç nə qeyd olunmayıb',
    },
    night: {
      asleep: '{date}: {hours}\u00A0saat {minutes}\u00A0dəq yuxu',
      inBed: '{date}: {hours}\u00A0saat {minutes}\u00A0dəq yataqda',
      nothing: '{date}: yuxu qeyd olunmayıb',
    },
    sources: {
      steps: 'Addımlar',
      sleep: 'Yuxu',
      stepsLine: 'Addımlar: {names}',
      sleepLine: 'Yuxu: {names}',
      none: 'Tapılmadı',
      builtInDevice: 'Apple cihazı (daxili sensor)',
    },
    details: {
      platformIos: 'Platforma: iOS (Apple Health)',
      platformAndroid: 'Platforma: Android (Health Connect)',
      osVersion: 'Sistem versiyası: {version}',
      appVersion: 'Tətbiq versiyası: {version}',
      timeZone: 'Saat qurşağı: {timeZone}',
      readAt: 'Oxunma vaxtı: {time}',
    },
    export: {
      title: '{app}: sağlamlıq məlumatlarının yoxlanışı',
      noDailyValues: 'Günlük dəyərlər daxil edilməyib.',
    },
  },
  // NEEDS NATIVE REVIEW: Family tab (F10; Seima, 22 Dec 2026; docs/localisation/native-review-batch-17.md). AZ of Dr.
  // Fatima's signed English (family.md 13). Rules: always "sağlamlıq yoldaşı", never "yoldaş" alone (it can mean a
  // spouse, G64); "Family" in a sentence is the tab name, "Yaxınlar bölməsi"; {name} never takes an ending, so it is the
  // subject, stands before "ilə", or follows a colon or " · ".
  family: {
    // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 8. Back-translation: "It is easier to stick to
    // healthy habits together with someone you know."
    intro: 'Tanıdığınız biri ilə birlikdə sağlam vərdişlərə sadiq qalmaq daha asandır.',
    signInToInvite: 'Sağlamlıq yoldaşı dəvət etmək üçün daxil olun',
    inviteButton: 'Sağlamlıq yoldaşı dəvət edin',
    gotInvite: 'Dəvət almısınız? Linki bu telefonda yenidən açın.',
    limit: 'Ən çoxu 5 sağlamlıq yoldaşınız ola bilər. Cavabını gözlədiyiniz dəvətlər də bu saya daxildir.',
    cancel: 'Ləğv edin',
    newTag: 'Yeni',
    state: {
      updatesWhenOnline: 'Yeniliklər internetə qoşulanda görünəcək.',
      signInForUpdates: 'Yenilikləri görmək üçün daxil olun.',
      loadError: 'Sağlamlıq yoldaşlarınızın siyahısını yükləmək mümkün olmadı.',
      updateError: 'Yenilikləri yükləmək mümkün olmadı.',
    },
    buddy: {
      score: 'Bal: {score}',
      scoreA11yLabel: '{name}: bal, 100-dən {score}',
      checkedIn: 'Bugünkü gündəlik qeyd tamamlanıb',
      focusDays: 'Bu həftə hədəf üzrə sayılan günlər: {count, plural, one {#} other {#}}',
      acceptedInvite: 'Dəvətinizi qəbul etdi',
      more: 'Daha çox',
      moreA11yLabel: '{name}: daha çox seçim',
      // "From the list": the same button removes an expired invite.
      remove: 'Siyahıdan çıxarın',
      block: 'Bloklayın',
    },
    name: {
      yours: 'Adınız',
      yoursHelper: 'Sağlamlıq yoldaşlarınız bu adı görür. Yalnız adınızı və ya ləqəbinizi yazsanız, kifayətdir.',
      theirs: 'Dəvət etdiyiniz şəxsin adı',
      errorEmpty: 'Əvvəlcə ad yazın.',
      errorLong: 'Ən çoxu 40 simvol yazın.',
      errorCharacters: 'Adda / və ya @ işarəsi ola bilməz.',
      shown: 'Sağlamlıq yoldaşlarınız sizi bu adla görür: {name}',
      change: 'Adınızı dəyişin',
      save: 'Yadda saxlayın',
      remove: 'Adınızı silin',
    },
    invite: {
      linkNote: 'Link bir nəfər üçündür və 7 gün işləyir.',
      countryNote: 'Sağlamlıq yoldaşları imkanı bəzi ölkələrdə mövcud deyil, ona görə link bəzi şəxslərdə işləməyə bilər.',
      share: 'Linki paylaşın',
      // From one person to another: "Gəlin … olaq" is warm and fits both a son and an older friend.
      shareMessage: 'Gəlin {app} tətbiqində bir-birimizə dəstək olaq: {link}',
      createError: 'Dəvəti yaratmaq mümkün olmadı. İnternet bağlantınızı yoxlayın.',
      pending: 'Cavab gözlənilir · {name}',
      shareAgain: 'Linki yenidən paylaşın',
      cancel: 'Dəvəti ləğv edin',
      expired: 'Dəvətin vaxtı bitib · {name}',
      again: 'Yenidən dəvət edin',
      againA11yLabel: 'Yenidən dəvət edin: {name}',
      removeA11yLabel: 'Dəvəti siyahıdan çıxarın: {name}',
      signInFirst: 'Dəvəti görmək üçün daxil olun.',
      received: '{name} sizi sağlamlıq yoldaşı olmağa dəvət edir',
      nothingShared: 'Qəbul etsəniz, {name} adınızı görəcək. Özünüz açmasanız, başqa heç nə paylaşılmır.',
      accept: 'Qəbul edin',
      decline: 'Xeyr, sağ olun',
      declineNote: 'İmtina etsəniz, {name} bu barədə xəbər almayacaq.',
      unavailable: 'Bu dəvətdən artıq istifadə etmək olmur. Yeni dəvət istəyin.',
      own: 'Bu, öz dəvətinizdir. Onu tanıdığınız birinə göndərin.',
      already: '{name} ilə artıq sağlamlıq yoldaşısınız.',
      full: 'Ən çoxu 5 sağlamlıq yoldaşınız ola bilər. Dəvəti qəbul etmək üçün onlardan birini siyahıdan çıxarın və ya göndərdiyiniz bir dəvəti ləğv edin.',
      openErrorOffline: 'Dəvəti açmaq mümkün olmadı. İnternet bağlantınızı yoxlayın.',
      openError: 'Dəvəti açmaq mümkün olmadı. Bir azdan yenidən cəhd edin.',
    },
    share: {
      title: 'Paylaşdıqlarım',
      titleFor: '{name} ilə paylaşdıqlarım',
      score: 'Bal',
      checkInDone: 'Gündəlik qeydin tamamlanması',
      focusProgress: 'Həftənin hədəfi üzrə irəliləyiş',
      row: '{name} · {items}',
      nothing: 'Hələ heç nə',
      separator: ', ',
      rowA11yLabel: '{name}. Paylaşdıqlarınız: {items}',
      rowNothingA11yLabel: '{name}. Hələ heç nə paylaşmırsınız',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 69. Back-translation: "Your health buddies never
      // see your answers about tobacco, e-cigarettes, alcoholic drinks, mood, weight and health numbers. Your score is
      // partly worked out from these answers, but your health buddies see only the number itself."
      neverShared:
        'Sağlamlıq yoldaşlarınız tütün, elektron siqaret, spirtli içki, əhval, çəki və sağlamlıq göstəriciləri barədə cavablarınızı heç vaxt görmür. Balınız qismən bu cavablar əsasında hesablanır, amma sağlamlıq yoldaşlarınız yalnız rəqəmin özünü görür.',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 70. Back-translation: "Progress on the week's
      // focus shows only the number of days, never what your focus is. If your focus is in the Smoke-free, Alcohol, Mood,
      // Body or Health numbers area, this progress isn't shared."
      focusNote:
        'Həftənin hədəfi üzrə irəliləyiş yalnız günlərin sayını göstərir, hədəfinizin nə olduğunu isə heç vaxt göstərmir. Hədəfiniz Tütünsüz, Spirtli içkilər, Əhval, Bədən və ya Sağlamlıq göstəriciləri sahəsindədirsə, bu irəliləyiş paylaşılmır.',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 71. Back-translation: "Sharing is off because use
      // of your health information is off. To share again, turn that use on, then choose what each health buddy will see."
      healthOff:
        'Sağlamlıq məlumatlarınızdan istifadə söndürüldüyü üçün paylaşım da söndürülüb. Yenidən paylaşmaq üçün bu istifadəni açın, sonra hər sağlamlıq yoldaşınızın nəyi görəcəyini seçin.',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 72. Back-translation: "Sharing is paused until you
      // answer the updated consent text about health information."
      agreementPaused: 'Sağlamlıq məlumatları üzrə yenilənmiş razılıq mətninə cavab verənə qədər paylaşım müvəqqəti dayandırılıb.',
      readAgreement: 'Razılıq mətnini oxuyun',
      updatePaused: 'Tətbiqi yeniləyənə qədər paylaşım müvəqqəti dayandırılıb.',
      updateToShare: 'Bunu paylaşmaq üçün tətbiqi yeniləyin.',
      offPending: 'Siz internetə qoşulana qədər {name} bunu hələ də görə bilər.',
      offPendingSignIn: 'Siz daxil olana qədər {name} bunu hələ də görə bilər.',
      endPending: 'Siz internetə qoşulana qədər {name} paylaşdıqlarınızı hələ də görə bilər.',
      endPendingSignIn: 'Siz daxil olana qədər {name} paylaşdıqlarınızı hələ də görə bilər.',
      healthOffPending: 'Siz internetə qoşulana qədər sağlamlıq yoldaşlarınız paylaşdıqlarınızı hələ də görə bilər.',
      healthOffPendingSignIn: 'Siz daxil olana qədər sağlamlıq yoldaşlarınız paylaşdıqlarınızı hələ də görə bilər.',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 120. Back-translation: "Sharing is off because you
      // changed your country. To share again, first accept the consent text about health information. Then choose what each
      // of your health buddies will see."
      countryChanged:
        'Ölkənizi dəyişdiyiniz üçün paylaşım söndürülüb. Yenidən paylaşmaq üçün əvvəlcə sağlamlıq məlumatları üzrə razılıq mətnini qəbul edin. Sonra hər sağlamlıq yoldaşınızın nəyi görəcəyini seçin.',
    },
    // "bəzi ölkələrdə … deyil" (not in some countries): "bütün ölkələrdə … deyil" could be read as "in no country".
    closed: {
      body: 'Sağlamlıq yoldaşları imkanı ölkənizdə mövcud deyil. Tətbiqdə qalan hər şey həmişəki kimi işləyir.',
      updateFirst: 'Yaxınlar bölməsindən istifadə etmək üçün tətbiqi yeniləyin.',
      notEverywhere: 'Sağlamlıq yoldaşları imkanı bəzi ölkələrdə mövcud deyil.',
    },
    // G66-G68. The three texts go from one person to another; register is question 1 in batch 17.
    cheer: {
      button: 'Dəstək olun',
      title: 'Dəstək olun: {name}',
      wellDone: 'Afərin',
      keepGoing: 'Belə davam',
      thinkingOfYou: 'Fikrimdəsiniz',
      heart: 'Ürək göndərin',
      sent: 'Dəstək göndərildi',
      waiting: 'İnternetə qoşulanda göndəriləcək',
      waitingSignIn: 'Daxil olanda göndəriləcək',
      error: 'Dəstəyiniz göndərilmədi.',
      received: 'Sizə dəstək göndərdi: {cheer}',
      receivedHeart: 'Sizə ürək göndərdi',
    },
    remove: {
      title: '{name} siyahınızdan çıxarılsın?',
      body: '{name} ilə artıq sağlamlıq yoldaşı olmayacaqsınız və paylaşım hər iki tərəfdən dayanacaq. {name} bu barədə mesaj almayacaq.',
    },
    block: {
      title: '{name} bloklansın?',
      body: '{name} ilə artıq sağlamlıq yoldaşı olmayacaqsınız və paylaşım hər iki tərəfdən dayanacaq. Siz blokdan çıxarana qədər bir-birinizə göndərdiyiniz dəvətlər işləməyəcək. {name} bu barədə mesaj almayacaq.',
    },
    blocked: {
      title: 'Bloklananlar',
      note: 'Blokdan çıxardığınız şəxs yenidən sağlamlıq yoldaşınız olmur. Bir-birinizi yenidən dəvət edə bilərsiniz.',
      noName: 'Blokladığınız şəxs',
      unblock: 'Blokdan çıxarın',
      unblockA11yLabel: 'Blokdan çıxarın: {name}',
      unblockNoNameA11yLabel: 'Blokladığınız şəxsi blokdan çıxarın',
    },
  },
  // The health-data consent screen's own button and tick-box line (MF-14), split from `aiConsent` with the same
  // text, so either screen can change without the other. AZ and JA are the `aiConsent` translations.
  healthConsent: {
    tickBoxError: 'Davam etmək üçün xanaya işarə qoyun.',
    agree: 'Razıyam, davam edin',
    // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW. "mağazasını" carries the ending, never {store}.
    updateApp: {
      title: 'Balınızdan istifadəyə davam etmək üçün tətbiqi yeniləyin',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 112. Back-translation: "The consent text about
      // health information has changed, and this version of the app can't show the new text. Until you update the app,
      // your score is paused. What you've already saved stays."
      body: 'Sağlamlıq məlumatları üzrə razılıq mətni dəyişib və tətbiqin bu versiyası yeni mətni göstərə bilmir. Tətbiqi yeniləyənə qədər balınız müvəqqəti dayandırılıb. Artıq saxladıqlarınız qalır.',
      open: '{store} mağazasını açın',
    },
    // The other reasons to ask again (RF-156). For counsel. All after the first clause is word for word `countryChanged`.
    // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "This consent text has
    // changed, so we're asking you again whether you agree. Until you agree, your score is temporarily stopped."
    changed: 'Bu razılıq mətni dəyişib, ona görə razı olub-olmadığınızı yenidən soruşuruq. Razılıq verənə qədər balınız müvəqqəti dayandırılıb.',
    // After a country change (RF-130). For counsel. The words in quotes are the button, `onboarding.consent.notNow`.
    // HW checked by Dr. Fatima 23 Dec 2026 (RF-130). NEEDS NATIVE REVIEW. Back-translation: "You changed your country,
    // so we're asking you again whether you agree. Until you agree, your score is temporarily stopped."
    countryChanged:
      'Ölkənizi dəyişdiniz, ona görə razı olub-olmadığınızı yenidən soruşuruq. Razılıq verənə qədər balınız müvəqqəti dayandırılıb.',
    // HW checked by Dr. Fatima 23 Dec 2026 (RF-130). NEEDS NATIVE REVIEW. Back-translation: "If you tap the Continue
    // without giving consent button, the use of your health information will be turned off. If AI reading is on, it will
    // be turned off too. If you want to give your answer later, close this screen."
    countryDeclineNote:
      '“Razılıq vermədən davam edin” düyməsinə toxunsanız, sağlamlıq məlumatlarınızdan istifadə söndürüləcək. Süni intellektlə oxuma açıqdırsa, o da söndürüləcək. Cavabı sonra vermək istəyirsinizsə, bu ekranı bağlayın.',
  },
  // NEEDS NATIVE REVIEW, LEGAL: Dr. Fatima's drafts from snap-confirm 15.6 for Seima and the native reviewer, split
  // into `lead` and `body` at the bold words. `agree` is the button named in her `statement` draft. Seima reviewed them
  // (30 Nov 2026) and translated `saveError` and the `more` page; the `more` text goes into the privacy policy's AI section.
  // RF-05 (consent text 0.2, Seima 12 Dec 2026, batch 11): `intro`, `what.body`, `kept.body`, `statement`,
  // `statementCheckbox`, `more.sent.body` and `more.howLong.body` redone from Dr. Fatima's signed English (rulings 2.1).
  // No "səs yazısı" in these keys: no audio is recorded or sent. Dr. Fatima's AZ changes applied (#302); then the
  // native legal reader. `me.privacy.aiOff.body` follows Dr. Fatima's new English (#302, batch 11 row 8).
  aiConsent: {
    title: 'Şəkil və ya səslə qeyd süni intellektlə işləyir',
    intro:
      'Yemək şəkillərinizi və analiz cavablarınızı, həmçinin dediklərinizin və ya yazdıqlarınızın mətnini oxumaq üçün onları süni intellekt xidmətinə göndəririk.',
    who: {
      lead: 'Kim oxuyur:',
      body: 'bizim üçün işləyən süni intellekt şirkəti, {AI_VENDOR_NAME}. Oxunma yeri: {AI_REGION}.',
    },
    what: {
      lead: 'Nəyi oxuyur:',
      body: 'yalnız göndərdiyinizi; yeməkləri, içkiləri, fəaliyyətləri və ya analiz cavabındakı rəqəmləri tapmaq üçün. Əhvalınızı heç vaxt qiymətləndirmir və səsinizin özünü heç vaxt almır.',
    },
    kept: {
      lead: 'Nə saxlanılır:',
      body: 'şəkil, fayl və ya mətn oxunandan dərhal sonra silinir. Onu nə biz saxlayırıq, nə də {AI_VENDOR_NAME} şirkəti. O, heç vaxt süni intellekti öyrətmək üçün istifadə olunmur. Yalnız yoxlayıb təsdiqlədiyinizi saxlayırıq.',
    },
    lab: {
      lead: 'Analiz cavabları:',
      body: 'süni intellekt bütün səhifəni görür, orada adınız ola bilər. Şəkli çəkməzdən əvvəl adınızı örtə bilərsiniz. Yalnız təsdiqlədiyiniz rəqəmlər saxlanılır.',
    },
    choice: {
      lead: 'Seçim sizindir:',
      body: 'əvəzində həmişə yeməkləri özünüz seçə və ya rəqəmləri özünüz yaza bilərsiniz. Bunu istənilən vaxt Profil → Məxfilik və məlumatlar bölməsində söndürə bilərsiniz.',
    },
    readMore: 'Ətraflı',
    // Seima-reviewed, needs native legal reader (consent ruling 4, 1 Dec 2026). The brackets cover the whole list, so
    // "sağlamlıq məlumatları" applies to every item, not only lab reports.
    statement:
      '“Razıyam, davam edin” düyməsinə toxunmaqla {app} tətbiqinin yemək şəkillərimi, oxunmaq üçün dediyim və ya yazdığım mətni və analiz cavablarımı (bunların hər birində sağlamlıq məlumatlarım görünə bilər) yuxarıda deyildiyi kimi oxunmaq üçün {AI_VENDOR_NAME} şirkətinə göndərməsinə razılıq verirəm.',
    // Seima-reviewed, needs native legal reader; AZ counsel to confirm the form (consent ruling 2, AZ lawyer question 7).
    // The Azerbaijan checkbox variant: the agreement line as the box's label (consent ruling 2).
    statementCheckbox:
      '{app} tətbiqinin yemək şəkillərimi, oxunmaq üçün dediyim və ya yazdığım mətni və analiz cavablarımı (bunların hər birində sağlamlıq məlumatlarım görünə bilər) yuxarıda deyildiyi kimi oxunmaq üçün {AI_VENDOR_NAME} şirkətinə göndərməsinə razıyam.',
    tickBoxError: 'Davam etmək üçün xanaya işarə qoyun.',
    agree: 'Razıyam, davam edin',
    decline: {
      lab: 'Əvəzində rəqəmləri yazın',
    },
    changed: 'Süni intellektlə oxuma qaydasını dəyişmişik. İstifadəyə davam etmək üçün bunu oxuyun və yenidən razılıq verin.',
    // RF-172 (Dr. Fatima, 2 Jan 2027): for team builds; NEEDS NATIVE REVIEW (batch 51).
    countryChanged:
      'Ölkənizi dəyişdiniz, ona görə razı olub-olmadığınızı yenidən soruşuruq. Razılıq verənə qədər süni intellektlə oxuma söndürülmüş qalır.',
    saveError: 'Seçiminiz yadda saxlanılmadı. Yenidən cəhd edin.',
    more: {
      title: 'Süni intellektlə oxuma necə işləyir',
      why: {
        lead: 'Niyə süni intellektdən istifadə edirik:',
        body: 'yeməyi, içkini və ya analiz cavabını bir neçə saniyəyə qeyd edə bilməyiniz üçün. Süni intellektlə oxuma istəyə bağlıdır: istənilən qeydi toxunaraq və ya yazaraq da əlavə edə bilərsiniz.',
      },
      sent: {
        lead: 'Nə göndərilir:',
        body: 'şəkil və ya fayl, yaxud oxunmaq üçün dediyiniz və ya yazdığınız mətn, həmçinin tətbiqin dili. Adınız, e-poçtunuz, balınız, Apple Health və ya Health Connect məlumatlarınız göndərilmir. Analiz cavabının şəklində kağızda yazılan hər şey görünür.',
      },
      whoWhere: {
        lead: 'Kim və harada:',
        body: '{AI_VENDOR_NAME}, {AI_VENDOR_ADDRESS}. Bu şirkət sorğunuzu {AI_REGION} ərazisində, məlumatların emalı haqqında müqavilə əsasında emal edir. Müqavilə başqa heç bir istifadəyə icazə vermir. {TRANSFER_LINE_IF_NEEDED}',
      },
      howLong: {
        lead: 'Nə qədər:',
        body: 'şəkil, fayl və ya mətn oxunandan dərhal sonra, adətən bir dəqiqə ərzində, həm serverlərimizdən, həm də {AI_VENDOR_NAME} şirkətində silinir. Hesabınızda yalnız təsdiqlədiyiniz məlumatlar saxlanılır. Analiz cavabının şəkli və ya faylı yalnız rəqəmlərini oxumaq üçün istifadə olunur, sonra silinir. Tətbiq onun nüsxəsini nə telefonunuzda, nə də hesabınızda saxlayır. Süni intellekt qeydlərinin sayını gündəlik limitlər və dəstək sualları üçün 35 gün saxlayırıq: tarix, növ, tarifiniz və oxumanın uğurlu olub-olmadığı. Məzmunu isə heç vaxt saxlamırıq.',
      },
      rights: {
        lead: 'Hüquqlarınız:',
        body: 'bunu istənilən vaxt Profil → Məxfilik və məlumatlar bölməsində söndürə bilərsiniz. Söndürdüyünüz andan yeni heç nə oxunmur; artıq oxunanlar isə bununla ləğv olunmur. Təsdiqlədiyiniz qeydlər siz onları və ya hesabınızı silənə qədər qalır.',
      },
      legal: {
        lead: 'Hüquqi əsas:',
        body: 'açıq razılığınız. {MARKET_LEGAL_LINE}',
      },
    },
  },
  // NEEDS NATIVE REVIEW, LEGAL: Dr. Fatima's drafts (snap-confirm 15.6), reviewed by Seima; `title` from her `choice`
  // draft. `on`, `off` and `loadError` by Seima.
  // F15 app lock. Seima, 1 Dec 2026 (inventory 600-604; G104, G105; needs native review).
  appLock: {
    title: '{app} tətbiqi kilidlidir',
    unlock: 'Kilidi açın',
    stillLocked: 'Hələ də kilidlidir. Yenidən cəhd etmək üçün “Kilidi açın” düyməsinə toxunun.',
    needsScreenLock: 'Tətbiq kilidindən istifadə etmək üçün əvvəlcə telefonunuzda ekran kilidi quraşdırın.',
    turnedOffNotice:
      'Bu telefonda artıq ekran kilidi olmadığı üçün tətbiq kilidi söndürülüb. Ekran kilidini quraşdırandan sonra onu Profil bölməsində yenidən aça bilərsiniz.',
  },
  me: {
    // RF-154 (permissions 7.1): the step that connects Apple Health or Health Connect after setup.
    // HW checked by Dr. Fatima 23 Dec 2026. NEEDS NATIVE REVIEW. Back-translations: native-review-batch-20.md.
    connectHealth: {
      title: 'Addım və yuxu məlumatlarınızı qoşun',
      body: 'Bu tətbiq balınızı hesablamaq və sizə təkliflər hazırlamaq üçün {healthApp} tətbiqindən addım və yuxu məlumatlarınızı oxuyur. Orada heç vaxt heç nə dəyişdirmir.',
      next: 'Sonra telefonunuz nəyi paylaşmaq istədiyinizi soruşa bilər.',
      connected:
        '{healthApp} tətbiqi addım və yuxu məlumatlarınızı paylaşandan sonra onlar Ana səhifədə görünəcək. Heç nə görünməsə, {healthApp} tətbiqini açın və {appIcon} tətbiqinə icazə verildiyini yoxlayın.',
    },
    privacy: {
      title: 'Məxfilik və məlumatlar',
      // NEEDS NATIVE REVIEW: RF-05, Dr. Fatima's signed English (#302), Seima 12 Dec 2026 (batch 11 rows 9-10, LEGAL).
      // "mətn", never "səs": no audio is sent. The row name is repeated in `healthOff.aiLine` (G91).
      aiReading: 'Şəkil və mətnin süni intellektlə oxunması',
      aiReadingHelper:
        'Yemək şəkillərini, analiz cavablarını və dediklərinizin və ya yazdıqlarınızın mətnini {AI_VENDOR_NAME} şirkəti oxuyur.',
      on: 'Açıq',
      off: 'Bağlı',
      loadError: 'Bu ayarı yükləmək mümkün olmadı.',
      // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW.
      shareHelper: 'Hər sağlamlıq yoldaşınızın nəyi görəcəyini seçin.',
      // RF-130 (Seima, 22 Dec 2026; docs/localisation/native-review-batch-18.md). NEEDS NATIVE REVIEW. Always "ölkə"; "region"
      // only in the name of the phone's own setting (G111). Country names as in `help.country.name`.
      country: {
        row: 'Ölkəniz',
        // HW checked by Dr. Fatima 22 Dec 2026 (RF-130), batch 18 row 2. Back-translation: "Which consent text about
        // health information is shown to you depends on this choice. At first the country is set by your phone's region
        // setting; it is never set by the place where you are. The Need help section has its own country setting."
        body: 'Sağlamlıq məlumatları üzrə hansı razılıq mətninin göstəriləcəyi bu seçimdən asılıdır. Ölkə əvvəlcə telefonunuzun region ayarına görə təyin olunur, olduğunuz yerə görə isə heç vaxt təyin olunmur. “Kömək lazımdır?” bölməsinin öz ölkə ayarı var.',
        eu: 'Avropa İttifaqı, Norveç, İslandiya, Lixtenşteyn və ya İsveçrə',
        uk: 'Böyük Britaniya',
        us: 'Amerika Birləşmiş Ştatları',
        jp: 'Yaponiya',
        az: 'Azərbaycan',
        ww: 'Başqa ölkə',
        change: 'Ölkəni dəyişin',
        readAgreement: 'Razılıq mətnini oxuyun',
        cancel: 'Ləğv edin',
        // HW checked by Dr. Fatima 23 Dec 2026 (RF-130). NEEDS NATIVE REVIEW. Back-translation: "Should your country be
        // changed?"
        confirmTitle: 'Ölkəniz dəyişdirilsin?',
        // HW checked by Dr. Fatima 23 Dec 2026 (RF-130). NEEDS NATIVE REVIEW. Back-translation: "In the country you
        // chose, the consent text about health information may be different, so we'll ask you again whether you agree.
        // Until you agree, your score will be temporarily stopped."
        confirmBody:
          'Seçdiyiniz ölkədə sağlamlıq məlumatları üzrə razılıq mətni fərqli ola bilər, ona görə razı olub-olmadığınızı yenidən soruşacağıq. Razılıq verənə qədər balınız müvəqqəti dayandırılacaq.',
        // RF-172 (Dr. Fatima, 2 Jan 2027): for team builds; NEEDS NATIVE REVIEW (batch 51). Only while AI reading is on.
        confirmAiReading:
          'Süni intellektlə oxuma da söndürüləcək. Ondan növbəti dəfə istifadə etmək istəyəndə razı olub-olmadığınızı yenidən soruşacağıq.',
      },
      paused: 'Müvəqqəti dayandırılıb',
      // HW checked by Dr. Fatima 22 Dec 2026 (RF-130), batch 18 row 11. Back-translation: "Until you answer the
      // consent text about health information, your score is temporarily stopped."
      healthPaused: 'Sağlamlıq məlumatları üzrə razılıq mətninə cavab verənə qədər balınız müvəqqəti dayandırılıb.',
      // HW checked by Dr. Fatima 23 Dec 2026 (RF-130). NEEDS NATIVE REVIEW. Back-translation: "Your score is temporarily
      // stopped. First update the app, then answer the consent text about health information."
      healthPausedUpdate: 'Balınız müvəqqəti dayandırılıb. Əvvəlcə tətbiqi yeniləyin, sonra sağlamlıq məlumatları üzrə razılıq mətninə cavab verin.',
      // RF-170. HW checked by Dr. Fatima 2 Jan 2027, for team builds. NEEDS NATIVE REVIEW (batch 54). Back-translation:
      // "AI reading is temporarily stopped too. If you accept the consent text about
      // health information, AI reading will be turned on again."
      aiReadingPaused: 'Süni intellektlə oxuma da müvəqqəti dayandırılıb. Sağlamlıq məlumatları üzrə razılıq mətnini qəbul etsəniz, süni intellektlə oxuma yenidən açılacaq.',
      // The first sentence of the line above. NEEDS NATIVE REVIEW with it.
      aiReadingPausedUpdate: 'Süni intellektlə oxuma da müvəqqəti dayandırılıb.',
      // F15 app lock row. Seima, 1 Dec 2026 (inventory 605, 606; needs native review). "ən azı 1 dəqiqə": it locks at 60 s.
      appLock: {
        row: 'Tətbiq kilidi',
        helper: 'Tətbiqi açanda və ya ondan çıxıb ən azı 1 dəqiqə sonra qayıdanda telefonunuzun ekran kilidini istəyir.',
      },
      // RF-196, DRAFT by Gunduz, 25 Dec 2026: for Seima, then NEEDS NATIVE REVIEW (LEGAL). `details.where` has the same words.
      crashReports: {
        row: 'Nasazlıq hesabatları',
        title: 'Nasazlıq hesabatları göndərilsin?',
        body: 'Tətbiq gözlənilmədən bağlansa, yaxud nəyisə yükləyə və ya yadda saxlaya bilməsə, bunları göndərir: vaxt, tətbiqin versiyası, telefonun iPhone və ya Android olması, sistemin versiyası, xətanın növü və xətanın kodumuzun harasında baş verdiyi. Cavablarınız və sağlamlıq məlumatlarınız heç vaxt göndərilmir. Avropa İttifaqındakı nasazlıq hesabatı xidmətimiz göndərmə zamanı internet ünvanınızı (IP ünvanını) görür, amma onu saxlamır. Hesabatlar 30 gündən sonra silinir. Bunu Profil bölməsində söndürə bilərsiniz.',
      },
      // Seima, 2 Dec 2026 (other-screens "Export my data"; AI draft, needs native review; `notProtected` LEGAL, HW).
      // "ixrac" as in onboarding `consent.rights`. Row in Siz imperative without "my", like `deleteHealth.row`.
      // `linkWords` = the words inside both `exportLine` values, exactly once.
      export: {
        row: 'Məlumatlarınızı ixrac edin',
        helper: 'Tətbiqin sizin haqqınızda saxladığı məlumatlar bir faylda.',
        notProtected: 'Faylı paylaşdıqda və ya yadda saxladıqda tətbiq onu artıq qorumur. Fayl kimdə olsa, onu oxuya bilər.',
        preparing: 'Faylınız hazırlanır…',
        failed: 'Faylınızı hazırlamaq mümkün olmadı. Heç nə dəyişmədi.',
        authReason: 'Məlumatlarınızı ixrac etmək üçün kimliyinizi təsdiqləyin.',
        linkWords: 'məlumatlarınızı ixrac edin',
        // In the exported file itself (RF-224). By Seima; meaning approved by Dr. Fatima, 1 Jan 2027; needs native review.
        sleepSyncNote:
          'sleep_sync: bu gecənin yuxu vaxtlarının hesabınızda olub-olmadığını göstərir. 0 = göndəriləcək heç nə yoxdur, 1 = göndərilməyi gözləyən dəyişiklik var, 2 = bu vaxtlar hələ hesabınızda olmaya bilər.',
      },
      // Seima-reviewed, needs native legal reader (consent ruling 3, Halimat's English, 1 Dec 2026). `healthDataHelper`
      // follows onboarding `consent.pointUse`; `confirm` and `cancel` follow G95, like `aiOff`.
      healthData: 'Balınız üçün sağlamlıq məlumatları',
      healthDataHelper: 'Yalnız balınızı hesablamaq və sizə təkliflər hazırlamaq üçün istifadə olunur.',
      healthOff: {
        title: 'Sağlamlıq məlumatlarınızdan istifadə söndürülsün?',
        body: 'Balınız, sahələrin səviyyələri və həftəlik icmal söndürüləcək. Artıq saxladıqlarınız qalır. Bunu Profil bölməsində yenidən aça bilərsiniz.',
        // From F15 (decision 51; inventory row 586). {healthApp} stays bare, no suffix (G86, G87).
        bodyWithDelete:
          'Balınız, sahələrin səviyyələri, həftəlik icmal və sağlamlıq göstəriciləri söndürüləcək, {healthApp} tətbiqindən addım və yuxu məlumatları da artıq oxunmayacaq. Məlumat paylaşdığınız insanlar balınızı görməyəcək. Artıq saxladıqlarınız bu telefonda qalır, amma istifadə olunmur. Profil bölməsində onları silə və ya bunu yenidən aça bilərsiniz.',
        // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 109. `bodyWithDelete` without the sentence about
        // people you share with; every other word is the same. NEEDS NATIVE REVIEW.
        bodyWithDeleteNoBuddies:
          'Balınız, sahələrin səviyyələri, həftəlik icmal və sağlamlıq göstəriciləri söndürüləcək, {healthApp} tətbiqindən addım və yuxu məlumatları da artıq oxunmayacaq. Artıq saxladıqlarınız bu telefonda qalır, amma istifadə olunmur. Profil bölməsində onları silə və ya bunu yenidən aça bilərsiniz.',
        // Its own paragraph, only while AI reading is on.
        // NEEDS NATIVE REVIEW: RF-05, Dr. Fatima's signed English (#302), Seima 12 Dec 2026 (batch 11 row 11, LEGAL).
        aiLine: 'Şəkil və mətnin süni intellektlə oxunması da söndürüləcək.',
        confirm: 'Söndürün',
        cancel: 'Açıq saxlayın',
        // RF-226 (architecture 5.3.13): a dialog on Home, with `common.ok`, when two answers differ and the app can't tell which
        // came last.
        // NEEDS NATIVE REVIEW: RF-226, Dr. Fatima, 27 Dec 2026, for team builds (LEGAL).
        answersDiffer:
          'Sağlamlıq məlumatlarınızdan istifadə barədə bir-birindən fərqli cavablarınız var. Hər ehtimala qarşı bu istifadəni söndürdük. Artıq saxladıqlarınız qalır, amma balınızı hesablamaq və sizə təkliflər hazırlamaq üçün istifadə olunmur. Profil bölməsində onları silə və ya bu istifadəni yenidən aça bilərsiniz.',
      },
      aiOff: {
        title: 'Süni intellektlə oxuma söndürülsün?',
        // NEEDS NATIVE REVIEW: RF-05, Dr. Fatima's signed English (#302), Seima 12 Dec 2026 (batch 11 row 8, LEGAL).
        // No "səs yazıları" any more. The text phrase is the one in `aiConsent.intro`.
        body: 'Şəkillər, analiz cavabları və dediklərinizin və ya yazdıqlarınızın mətni oxunmaq üçün göndərilməyəcək. Artıq saxladıqlarınız qalır. Yeməkləri yenə də seçə və rəqəmləri yaza bilərsiniz.',
        confirm: 'Söndürün',
        cancel: 'Açıq saxlayın',
      },
      // F15. `deleteHealth`: Seima's AZ from the string inventory, rows 587-597 (needs native legal reader).
      deleteHealth: {
        row: 'Sağlamlıq məlumatlarınızı silin',
        rowHelper: 'Hesabınız və ayarlarınız qalır.',
        title: 'Sağlamlıq məlumatlarınız silinsin?',
        intro: 'Bu, sağlamlıq məlumatlarınızı bu telefondan silir. Hesabınız qalır, ona görə tətbiqdən istifadəyə davam edə bilərsiniz.',
        // RF-08 (Seima, 6 Dec 2026): AZ of Dr. Fatima's signed EN (#233). Needs her AZ check, then a native and legal
        // reader. "digər telefonlarınızdan" stays only while the health erase reaches other phones (F15 checklist 9).
        introSignedIn:
          'Bu, sağlamlıq məlumatlarınızı bu telefondan, digər telefonlarınızdan və serverlərimizdən silir. Hesabınız qalır, ona görə tətbiqdən istifadəyə davam edə bilərsiniz.',
        // HW checked by Dr. Fatima 23 Dec 2026 (RF-162). NEEDS NATIVE REVIEW, LEGAL until counsel. Back-translation:
        // On your other phones, your health information will be deleted the next time you open the app on that phone.
        // For this, you must be signed in to your account on that phone and the phone must be connected to the
        // internet. If you are giving one of your phones to someone else, first delete the app from that phone.
        otherPhonesSignedIn:
          'Digər telefonlarınızda sağlamlıq məlumatlarınız tətbiqi həmin telefonda növbəti dəfə açanda silinəcək. Bunun üçün həmin telefonda hesabınıza daxil olmuş olmalısınız və telefon internetə qoşulu olmalıdır. Telefonlarınızdan birini başqasına verirsinizsə, əvvəlcə tətbiqi həmin telefondan silin.',
        deletedTitle: 'Nələr silinir',
        deleted: {
          answers: 'Gündəlik qeydlərdə, həftəlik icmallarda və digər suallarda verdiyiniz cavablar',
          logs: 'Qeyd etdiyiniz yeməklər, fəaliyyətlər və xırda vərdişlər',
          numbers: 'Əlavə etdiyiniz sağlamlıq göstəriciləri, analiz cavabları, bel ölçüsü və çəki',
          fromHealthApp: '{healthApp} tətbiqindən köçürülmüş addım, yuxu və digər məlumatlar',
          tobacco: 'Tütünlə bağlı cavablarınız və tərk etmə planınız',
          // NEEDS NATIVE REVIEW (batch 37). Flag LEGAL.
          wheelchair: 'Təkərli kreslodan istifadə barədə cavabınız',
          focusAndWhy: 'Ən çox yaxşılaşdırmaq istədiyiniz şey və sağlam qalmaq istəməyinizin səbəbi',
          history: 'Balınızın və həftəlik hədəflərinizin tarixçəsi',
        },
        keptTitle: 'Nələr qalır',
        kept: {
          account: 'Hesabınız və varsa, ödənişli tarifiniz. Silmək tarifinizi ləğv etmir.',
          profile: 'Doğum iliniz, cinsiniz, boyunuz və adi gününüz',
          // RF-299. NEEDS NATIVE REVIEW (batch 40).
          settingsNoBuddies: 'Ayarlarınız və xatırlatmalarınız',
          settings: 'Ayarlarınız, xatırlatmalarınız və sağlamlıq yoldaşlarınız',
          // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW.
          settingsAndSharing: 'Ayarlarınız, xatırlatmalarınız, sağlamlıq yoldaşlarınız və onlarla nəyi paylaşmağı seçdiyiniz',
          choices: 'Nəyə razılıq verdiyinizin və nəyi söndürdüyünüzün qeydi. Seçimlərinizə əməl etdiyimizi göstərmək üçün onu saxlayırıq.',
          healthApp: '{healthApp} tətbiqindəki hər şey. Biz yalnız öz nüsxəmizi silirik.',
        },
        // Decision 58, Round 20 (Seima, inventory 592): sleep "bundan sonra", steps "gecə yarısından başlayan növbəti tam
        // gündən". No "sabah" (tomorrow): wrong after midnight.
        restartLine:
          'Balınız əvvəldən formalaşmağa başlayacaq. {healthApp} tətbiqindən yuxu məlumatları bundan sonra, addım məlumatları isə gecə yarısından başlayan növbəti tam gündən etibarən yenidən köçürüləcək. Bunu istəmirsinizsə, əvvəlcə sağlamlıq məlumatlarından istifadəni söndürün.',
        exportLine: 'Nüsxəsini saxlamaq istəsəniz, əvvəlcə məlumatlarınızı ixrac edin.',
        undoLine: 'Bunu geri qaytarmaq mümkün deyil.',
        continue: 'Davam edin',
        cancel: 'Ləğv edin',
        confirmTitle: 'Sağlamlıq məlumatlarınız indi silinsin?',
        confirmBody: 'Məlumatlar bu telefondan dərhal silinəcək. Bunu geri qaytarmaq mümkün deyil.',
        // HW checked by Dr. Fatima 23 Dec 2026 (RF-162). NEEDS NATIVE REVIEW, LEGAL until counsel. Back-translation:
        // The information will be deleted from this phone and from our servers straight away. Backup copies will be
        // deleted within 30 days. This can't be undone.
        confirmBodySignedIn:
          'Məlumatlar bu telefondan və serverlərimizdən dərhal silinəcək. Ehtiyat nüsxələr 30 gün ərzində silinəcək. Bunu geri qaytarmaq mümkün deyil.',
        confirm: 'Silin',
        keep: 'Silməyin',
        working: 'Sağlamlıq məlumatlarınız silinir…',
        doneTitle: 'Sağlamlıq məlumatlarınız silindi',
        doneBody: 'Hesabınız və ayarlarınız yerindədir. İstədiyiniz vaxt yenidən məlumat əlavə etməyə başlaya bilərsiniz.',
        // Signed in added 23 Dec 2026 (RF-162; Dr. Fatima approved the English and checked the AZ). NEEDS NATIVE
        // REVIEW, LEGAL until counsel. Back-translation: Your health information was deleted from this phone. The
        // next time the app is open on this phone, the information will be deleted from our servers. For this, you
        // must be signed in to your account on this phone and the phone must be connected to the internet. Within 30
        // days after it is deleted from our servers, the information will be deleted from backup copies too. Health
        // information you add on another phone until it is deleted from our servers will be deleted too.
        doneServerPending:
          'Sağlamlıq məlumatlarınız bu telefondan silindi. Növbəti dəfə tətbiq bu telefonda açıq olanda məlumatlar serverlərimizdən silinəcək. Bunun üçün bu telefonda hesabınıza daxil olmuş olmalısınız və telefon internetə qoşulu olmalıdır. Serverlərimizdən silinəndən sonra 30 gün ərzində məlumatlar ehtiyat nüsxələrdən də silinəcək. Serverlərimizdən silinənə qədər başqa telefonda əlavə etdiyiniz sağlamlıq məlumatları da silinəcək.',
        // RF-183 (Seima, 25 Dec 2026; batch 22 rows 1-2). Meaning checked by Dr. Fatima, 25 Dec 2026. NEEDS NATIVE REVIEW,
        // LEGAL until counsel. The short version is the same text without its last sentence; change both together.
        doneExportLeft: 'Şəxsi məlumatların olduğu ixrac faylının tətbiqdəki nüsxəsini bu telefondan hələ silmək mümkün olmadı. Tətbiq növbəti dəfə işə düşəndə bu nüsxəni silməyə yenidən cəhd edəcək. Tətbiqin özünü telefondan silsəniz, bu nüsxə də silinəcək.',
        doneExportLeftServerPending: 'Şəxsi məlumatların olduğu ixrac faylının tətbiqdəki nüsxəsini bu telefondan hələ silmək mümkün olmadı. Tətbiq növbəti dəfə işə düşəndə bu nüsxəni silməyə yenidən cəhd edəcək.',
        // RF-158, RF-183 (Seima, 25 Dec 2026; batch 22 rows 3-4). Meaning checked by Dr. Fatima, 25 Dec 2026. NEEDS NATIVE
        // REVIEW, LEGAL until counsel. The short version is the same text without its last sentence; change both together.
        donePhotoLeft: 'Süni intellektlə oxuma üçün istifadə edilmiş bir şəkli bu telefondan hələ silmək mümkün olmadı. Tətbiq növbəti dəfə işə düşəndə şəkli silməyə yenidən cəhd edəcək. Tətbiqin özünü telefondan silsəniz, şəkil də silinəcək.',
        donePhotoLeftServerPending: 'Süni intellektlə oxuma üçün istifadə edilmiş bir şəkli bu telefondan hələ silmək mümkün olmadı. Tətbiq növbəti dəfə işə düşəndə şəkli silməyə yenidən cəhd edəcək.',
        // RF-183 (Seima, 25 Dec 2026; batch 22 row 5). Meaning checked by Dr. Fatima, 25 Dec 2026. NEEDS NATIVE REVIEW,
        // LEGAL until counsel. As `doneServerPending` without its first sentence; change both together.
        doneServerPendingFileLeft: 'Növbəti dəfə tətbiq bu telefonda açıq olanda sağlamlıq məlumatlarınız serverlərimizdən silinəcək. Bunun üçün bu telefonda hesabınıza daxil olmuş olmalısınız və telefon internetə qoşulu olmalıdır. Serverlərimizdən silinəndən sonra 30 gün ərzində məlumatlar ehtiyat nüsxələrdən də silinəcək. Serverlərimizdən silinənə qədər başqa telefonda əlavə etdiyiniz sağlamlıq məlumatları da silinəcək.',
        doneOffLine: 'Balınız hələlik söndürülüb. Onu Profil bölməsində yenidən aça bilərsiniz.',
        done: 'Hazırdır',
        failedTitle: 'Sağlamlıq məlumatlarınız silinmədi',
        failedBody: 'Nəsə buna mane oldu və heç nə dəyişmədi. Yenidən cəhd edə bilərsiniz.',
        retry: 'Yenidən cəhd edin',
        notNow: 'İndi yox',
      },
      // NEEDS NATIVE LEGAL REVIEW. Seima's AZ of Halimat's final English (other-screens section 3; Dr. Fatima 9.5,
      // Round 20), inventory 610-619 and 620-631. `{store}` / `{healthApp}` never take a suffix ("vasitəsilə",
      // "tətbiqindəki", izafet on the noun after them). Unchanged keys keep their earlier translations.
      deleteAccount: {
        row: 'Hesabınızı silin',
        title: 'Hesabınız silinsin?',
        intro: 'Bu, {app} tətbiqinin bu telefonda saxladığı hər şeyi silir. Sonra tətbiq, ilk dəfə açdığınız kimi, yenidən başlayır.',
        introSignedIn:
          'Bu, hesabınızı və içindəki hər şeyi həm bu telefondan, həm də serverlərimizdən silir. Sonra tətbiq, ilk dəfə açdığınız kimi, yenidən başlayır.',
        storeNotice: 'Hesabınızı silmək ödənişli tarifinizi ləğv etmir. Ödənişi dayandırmaq üçün əvvəlcə tarifi {store} vasitəsilə ləğv edin.',
        storeNoticeAnyStore:
          'Ödənişli tarifiniz varsa, hesabınızı silmək onu ləğv etmir. Ödənişi dayandırmaq üçün hesabı silməzdən əvvəl tarifi aldığınız tətbiq mağazasında ləğv edin.',
        storeApple: 'App Store',
        storeGoogle: 'Google Play',
        manageSubscription: '{store} abunəliklərini açın',
        familyPayerLine: 'Ailə tarifiniz bitir və ona daxil olanlar Pulsuz tarifə qayıdır. Onların öz məlumatları silinmir.',
        deletedTitle: 'Nələr silinir',
        deleted: {
          account: 'Hesabınız və giriş məlumatlarınız',
          health: 'Sağlamlıq məlumatlarınız, bal tarixçəniz, gündəlik qeydləriniz və digər qeydləriniz',
          profile: 'Profiliniz və ayarlarınız, o cümlədən xatırlatmalar və tətbiq kilidi',
          buddies: 'Sağlamlıq yoldaşlarınızla bağlantılarınız',
          family: 'Ailə tarifinə üzvlüyünüz',
        },
        keptTitle: 'Nələr qalır',
        keptHealthApp: '{healthApp} tətbiqindəki hər şey. Biz yalnız öz nüsxəmizi silirik.',
        keptPaidPlan: 'Varsa, ödənişli tarifiniz – onu tətbiq mağazasında ləğv edənə qədər',
        // Link text: "məlumatlarınızı ixrac edin" (as `deleteHealth.exportLine`, inventory 593).
        exportLine: 'Nüsxəsini saxlamaq istəsəniz, əvvəlcə məlumatlarınızı ixrac edin.',
        undoLine: 'Bunu geri qaytarmaq mümkün deyil.',
        continue: 'Davam edin',
        cancel: 'Ləğv edin',
        confirmTitle: 'Hesabınız indi silinsin?',
        confirmBody: 'Hər şey bu telefondan dərhal silinəcək. Bunu geri qaytarmaq mümkün deyil.',
        confirmBodySignedIn:
          'Məlumatlarınız bu telefondan və serverlərimizdən dərhal, ehtiyat nüsxələrdən isə 30 gün ərzində silinəcək. Bunu geri qaytarmaq mümkün deyil.',
        confirm: 'Hesabı silin',
        keep: 'Hesab qalsın',
        working: 'Hesabınız silinir…',
        offlineTitle: 'İnternet bağlantısı yoxdur',
        offlineBody: 'Hesabınızı silmək üçün internetə qoşulun və yenidən cəhd edin. Heç nə dəyişmədi.',
        failedTitle: 'Hesabınız silinmədi',
        failedBody: 'Nəsə buna mane oldu və heç nə dəyişmədi. Yenidən cəhd edə bilərsiniz.',
        unknownTitle: 'Hesabınızın silinib-silinmədiyini yoxlaya bilmədik',
        unknownBody:
          'Serverlərimizdən cavab gəlmədi, ona görə hesabınız artıq silinmiş ola bilər. İnternet bağlantınızı yoxlayın, sonra başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun.',
        wipeFailedTitle: 'Hesabınız silindi',
        // RF-145 (Seima, 23 Dec 2026; batch 21 row 17). Meaning checked by Dr. Fatima, 23 Dec 2026. NEEDS NATIVE REVIEW,
        // LEGAL until counsel. "Tries again", never "finishes".
        wipeFailedBody:
          'Məlumatlarınızın bir hissəsi hələ də bu telefondadır. Silməni başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda məlumatları silməyə yenidən cəhd ediləcək. Tətbiqin özünü telefondan silsəniz, bu məlumatlar da silinəcək.',
        // RF-183: the same without its last sentence, while a health deletion may still have to be sent from this phone.
        // Change both together.
        wipeFailedBodyServerPending:
          'Məlumatlarınızın bir hissəsi hələ də bu telefondadır. Silməni başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda məlumatları silməyə yenidən cəhd ediləcək.',
        doneTitle: 'Hesabınız silindi',
        doneBody: '{app} tətbiqinin bu telefonda saxladığı hər şey silindi.',
        doneBodySignedIn: 'Məlumatlarınız bu telefondan və serverlərimizdən silindi. Ehtiyat nüsxələr 30 gün ərzində silinir.',
        donePlanLine: '{store} vasitəsilə aldığınız ödənişli tarif hələ də aktivdir. Ödənişi dayandırmaq üçün tarifi orada ləğv edin.',
        done: 'Hazırdır',
        deletedNotice: 'Hesabınız silindi.',
        // Round 22 receipt states (Halimat #148, other-screens 3; hosted builds only). EN signed off by Dr. Fatima, 3 Dec
        // (receipt-registration-check section 6). Seima's drafts from batch 6 section 9 (inventory 675-683), awaiting
        // Dr. Fatima's AZ/JA check and native review (batch 7). "silməyi başa çatdırmaq" is the same "finish" verb in
        // `keptToast` and `signInAgainBody`. {supportEmail} comes from `support.email` config and never takes a suffix:
        // "ünvanına" carries the case. The name stays bare in `emailSubject` (the ending sits on "hesabımın").
        keepAccount: 'Hesabım qalsın',
        keptToast: 'Hesabınızı silməyi başa çatdırmaq barədə sizə artıq xatırlatmayacağıq.',
        signInAgainBody: 'Hesabınızı silməyi başa çatdırmaq üçün yenidən daxil olun.',
        signIn: 'Daxil olun',
        capBody:
          'Hesabın silinməsini tətbiqdən başa çatdırmaq mümkün deyil və heç nə dəyişmədi. {supportEmail} ünvanına yazın, hesabınızı biz siləcəyik.',
        capBodyWeb:
          'Hesabın silinməsini tətbiqdən başa çatdırmaq mümkün deyil və heç nə dəyişmədi. Hesabınızı saytımızda silə və ya {supportEmail} ünvanına yaza bilərsiniz.',
        emailUs: 'Bizə e-poçtla yazın',
        emailSubject: '{app} tətbiqindəki hesabımın silinməsi',
        openWebDelete: 'Hesabı silmə səhifəsini açın',
        retry: 'Yenidən cəhd edin',
        notNow: 'İndi yox',
      },
    },
  },
  // NEEDS NATIVE (LEGAL) REVIEW. Sign-out and the account mismatch screen (architecture 5.3.3). Seima's AZ of
  // Halimat's final English (other-screens, 4 Dec 2026; Dr. Fatima signed off the English 4 Dec; her AZ check
  // pending). Inventory rows 684-699. "Sign in" = "daxil olun" and "sign out" = "hesabdan çıxın" as `onboarding.signIn`.
  // "Removes" (comes back) = "bu telefondan çıxarır"; "deletes" (gone) = "silir". "welcome screen" as `deleteAccount.intro`.
  // {healthApp} bare (G86): "{healthApp} tətbiqində". No suffix on `#` or on a closing "}}".
  account: {
    signOutRow: 'Hesabdan çıxın',
    // RF-29, sign-in outside onboarding (Seima, 12 Dec 2026; batch 10 rows 1-3). AZ of Halimat's English in
    // other-screens section 7 (#271, Dr. Fatima approved). `signIn.body` follows the CHANGED English there ("…to your
    // account, so you can also use it on another phone"), the same line en.ts now has (this PR).
    // Row = the screen title `onboarding.signIn.title`. "Saxlamaq" as `signOut.checking`, not "ehtiyat nüsxə" (that is
    // our 30-day backups in `deleteAccount`). `unavailable` opens as `onboarding.signIn.unavailable`. Dr. Fatima
    // checked 13 Dec: approved, JA row 2 changed (AZ rows 1-3 approved as written). Native review still to come.
    signInRow: 'Daxil olun',
    signIn: {
      body: 'Məlumatlarınızı hesabınızda saxlamaq və onlardan başqa telefonda da istifadə etmək üçün daxil olun.',
      unavailable: 'Hesaba daxil olmaq hələ mümkün deyil. Məlumatlarınız bu telefonda qalır.',
    },
    signOut: {
      title: 'Bu telefonda hesabdan çıxmaq istəyirsiniz?',
      body: 'Hesabınızdakı hər şey serverlərimizdə qalır və yenidən daxil olanda bu telefona qayıdır. Tətbiq isə məlumatlarınızı bu telefondan çıxarır və ilk dəfə açdığınız kimi yenidən başlayır.',
      // Seima, 26 Dec 2026, step1-strings.md row 89. NEEDS NATIVE REVIEW (batch 27).
      settingsLine:
        'Tətbiq kilidi, dil və ölçü vahidi seçimləriniz, “Kömək lazımdır?” üçün seçdiyiniz ölkə və xatırlatma ayarlarınız yalnız bu telefonda saxlanılır. Daxil olandan sonra onları yenidən quracaqsınız. O vaxta qədər bu telefonda xatırlatmalar dayanır.',
      // RF-210, NEEDS NATIVE REVIEW: step1-strings.md rows 96 to 103 (Seima); meaning checked by Dr. Fatima, 26 Dec 2026.
      onlyHere: {
        heading: 'Yalnız bu telefonda saxlanılır',
        intro: 'Hesabdan indi çıxsanız, bunlar silinəcək və geri qayıtmayacaq:',
        unfinishedReview: 'Hələ bitməmiş həftəlik icmaldakı cavablarınız',
        sleepTimes: 'Təsdiqlədiyiniz yuxu vaxtları',
        logDetails: 'Yemək və içki qeydlərinizin bəzi təfərrüatları, məsələn, spirtin miqdarı',
        setupAnswers: 'Başlanğıcda verdiyiniz bəzi cavablar: sağlam qalmağın sizin üçün nəyə görə vacib olduğu (özünüzün yazdıqlarınız da daxil olmaqla) və siqaret çəkirsinizsə, gündə neçə siqaret çəkdiyiniz',
        export: 'Nüsxəsini saxlamaq istəsəniz, əvvəlcə məlumatlarınızı ixrac edin.',
      },
      // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW. "nə varsa" (whatever there is): true also when nothing is.
      buddiesLine:
        'Paylaşdığınız nə varsa, sağlamlıq yoldaşlarınız onu yenə də görə bilər. Bunu dayandırmaq üçün əvvəlcə Yaxınlar bölməsində paylaşımı söndürün.',
      healthAppLine: '{healthApp} tətbiqində heç nə dəyişmir.',
      confirm: 'Hesabdan çıxın',
      cancel: 'Ləğv edin',
      checking: 'Son dəyişiklikləriniz hesabınızda saxlanılır…',
      working: 'Hesabdan çıxılır və məlumatlarınız bu telefondan çıxarılır…',
      failed: 'Hesabdan çıxmaq başa çatmadı. Bu telefondan heç nə silinmədi. Yenidən cəhd edə bilərsiniz.',
      retry: 'Yenidən cəhd edin',
      // RF-145 (Seima, 23 Dec 2026; batch 21 row 18). Meaning checked by Dr. Fatima, 23 Dec 2026. NEEDS NATIVE REVIEW,
      // LEGAL until counsel. "Tries again", never "finishes".
      wipeFailed:
        'Hesabdan çıxmaq başa çatmadı. Məlumatlarınızın bir hissəsi hələ də bu telefondadır. Başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda hesabdan çıxmağa yenidən cəhd ediləcək. Tətbiqin özünü telefondan silsəniz, bu məlumatlar da telefondan çıxarılacaq.',
      // RF-183: the same without its last sentence, while a health deletion may still have to be sent from this phone.
      // Change both together.
      wipeFailedServerPending:
        'Hesabdan çıxmaq başa çatmadı. Məlumatlarınızın bir hissəsi hələ də bu telefondadır. Başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda hesabdan çıxmağa yenidən cəhd ediləcək.',
      doneNotice: 'Hesabdan çıxdınız.',
    },
    unsynced: {
      title: 'Bəzi dəyişikliklər hələ hesabınıza çatmayıb',
      body: '{count, plural, one {# dəyişiklik} other {# dəyişiklik}} hələ hesabınıza çatmayıb. İnternet bağlantınızı yoxlayın, sonra “Yenidən cəhd edin” düyməsinə toxunun. İndi hesabdan çıxsanız, {count, plural, one {bu dəyişiklik} other {bu dəyişikliklər}} bu telefondan silinəcək. Bunu geri qaytarmaq mümkün deyil.',
      stuckTitle: 'Bəzi dəyişikliklər hesabınıza çata bilmir',
      stuckLine:
        '{count, plural, one {# dəyişiklik} other {# dəyişiklik}} hesabınızda saxlanıla bilmədi. Yenidən cəhd etmək kömək etməyəcək, amma tətbiqi yeniləmək kömək edə bilər. İndi hesabdan çıxsanız, {count, plural, one {bu dəyişiklik} other {bu dəyişikliklər}} bu telefondan silinəcək. Bunu geri qaytarmaq mümkün deyil.',
      heldLine:
        'Bəzi məlumatlarınız yalnız bu telefonda saxlanılır, çünki Profil bölməsində “Balınız üçün sağlamlıq məlumatları” söndürülüb. İndi hesabdan çıxsanız, onlar bu telefondan silinəcək. Bunu geri qaytarmaq mümkün deyil.',
      // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW.
      buddyLine: '{name} paylaşdıqlarınızı hələ də görə bilər. İndi hesabdan çıxsanız, bu dəyişiklik edilməyəcək.',
      buddiesLine: 'Sağlamlıq yoldaşlarınız paylaşdıqlarınızı hələ də görə bilər. İndi hesabdan çıxsanız, bu dəyişiklik edilməyəcək.',
      retry: 'Yenidən cəhd edin',
      confirm: 'Yenə də hesabdan çıxın',
      cancel: 'Ləğv edin',
    },
    // Sign-out with a health delete not yet on the server (F15 E2; Seima, 12 Dec 2026; batch 10 rows 4-5). AZ of
    // Dr. Fatima's English (#261), confirmed by Halimat (other-screens section 7). Button names match the buttons word
    // for word: “Yenidən cəhd edin” (`unsynced.retry`), “Sağlamlıq məlumatlarınızı silin” (`deleteHealth.row`, G102).
    // "nüsxə" = the server's copy; "yenidən quraşdırmaq" = reinstall. Second sentence = `unsynced.body`. Scrolls at 200%.
    // HEALTH-ADJACENT (deletion, LEGAL until counsel). Dr. Fatima checked 13 Dec: approved, JA row 2 changed (AZ rows
    // 4-5 approved as written; her optional clarity note on "onların nüsxəsi" is a batch 10 question for the native
    // reviewer, not applied). Still needs native and legal review.
    erasePending: {
      title: 'Sağlamlıq məlumatlarınız hələ də hesabınızdadır',
      body:
        'Sağlamlıq məlumatlarınızı bu telefonda sildiniz, amma bu silmə hələ serverlərimizə çatmayıb, ona görə orada hələ də onların nüsxəsi var. İnternet bağlantınızı yoxlayın, sonra “Yenidən cəhd edin” düyməsinə toxunun. İndi hesabdan çıxsanız, bu nüsxə siz bu hesabla bu telefonda yenidən daxil olana qədər serverlərimizdə qalacaq. Həmin vaxt, telefona heç nə qayıtmazdan əvvəl, nüsxə silinəcək. Başqa telefonda və ya tətbiqi yenidən quraşdırdıqdan sonra daxil olsanız, nüsxə oraya qayıda bilər. Onu silmək üçün “Sağlamlıq məlumatlarınızı silin” seçimindən yenidən istifadə edin.',
    },
    mismatch: {
      title: 'Bu telefonda başqa hesabın məlumatları var',
      body: 'Bu telefondakı məlumatlar indi daxil olduğunuz hesaba yox, burada əvvəl istifadə olunan hesaba aiddir. İki hesab arasında heç nə ötürülməyib. Əvvəlki hesabla daxil ola və ya bu telefondakı məlumatları silib davam edə bilərsiniz.',
      // Impersonal ("daxil olunub"), never "you" (Dr. Fatima condition 4). Brand names bare, as the in-app buttons.
      methodHint:
        '{method, select, apple {Əvvəlki hesaba Apple ilə daxil olunub.} google {Əvvəlki hesaba Google ilə daxil olunub.} other {Əvvəlki hesaba e-poçt ünvanı ilə daxil olunub.}}',
      signInEarlier: 'Əvvəlki hesabla daxil olun',
      deleteData: 'Bu telefondakı məlumatları silin',
      deleteTitle: 'Bu telefondakı məlumatlar silinsin?',
      deleteBody:
        'Bu, {app} tətbiqinin bu telefonda saxladığı hər şeyi silir. Əvvəlki hesabda olanlar orada, serverlərimizdə qalır. Sonra indi daxil olduğunuz hesabla davam edirsiniz və həmin hesabın öz məlumatları bu telefona gəlir.',
      deleteConfirm: 'Silin və davam edin',
      checking: 'Bu telefondakı məlumatlar yoxlanılır…',
      unsyncedTitle: 'Bəzi dəyişikliklər hələ əvvəlki hesaba çatmayıb',
      unsyncedBody:
        'Bu telefondakı {count, plural, one {# dəyişiklik} other {# dəyişiklik}} hələ əvvəlki hesaba çatmayıb. {count, plural, one {Onu} other {Onları}} saxlamaq üçün əvvəlki hesabla daxil olun. İndi silsəniz, {count, plural, one {bu dəyişiklik} other {bu dəyişikliklər}} bu telefondan silinəcək. Bunu geri qaytarmaq mümkün deyil.',
      stuckTitle: 'Bəzi dəyişikliklər əvvəlki hesaba çata bilmir',
      stuckLine:
        'Bu telefondakı {count, plural, one {# dəyişiklik} other {# dəyişiklik}} əvvəlki hesabda saxlanıla bilmədi. Əvvəlki hesabla daxil olub tətbiqi yeniləmək kömək edə bilər. İndi silsəniz, {count, plural, one {bu dəyişiklik} other {bu dəyişikliklər}} bu telefondan silinəcək. Bunu geri qaytarmaq mümkün deyil.',
      deleteUnsyncedConfirm: 'Yenə də silin',
      working: 'Bu telefondakı məlumatlar silinir…',
      failed: 'Bu telefondakı məlumatlar silinmədi və heç nə dəyişmədi. Yenidən cəhd edə bilərsiniz.',
      // RF-145 (Seima, 23 Dec 2026; batch 21 row 19). Meaning checked by Dr. Fatima, 23 Dec 2026. NEEDS NATIVE REVIEW,
      // LEGAL until counsel. "Tries again", never "finishes".
      wipeFailed:
        'Əvvəlki hesabın məlumatlarının bir hissəsi hələ də bu telefondadır. Silməni başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda məlumatları silməyə yenidən cəhd ediləcək. Tətbiqin özünü telefondan silsəniz, bu məlumatlar da silinəcək.',
      // RF-183: the same without its last sentence, while a health deletion may still have to be sent from this phone.
      // Change both together.
      wipeFailedServerPending:
        'Əvvəlki hesabın məlumatlarının bir hissəsi hələ də bu telefondadır. Silməni başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda məlumatları silməyə yenidən cəhd ediləcək.',
      doneNotice: 'Əvvəlki hesabın məlumatları bu telefondan silindi.',
      // RF-126, nobody signed in (Seima, 22 Dec 2026; batch 16 rows 1-3). NEEDS NATIVE REVIEW; row 3 LEGAL until
      // counsel. Impersonal "daxil olunmazdan əvvəl": the reader may not be the one who signed in. Row 3 = `deleteBody`
      // and the last sentence of `deleteAccount.intro`.
      titleSignedOut: 'Bu telefondakı məlumatları görmək üçün daxil olun',
      bodySignedOut:
        'Bu məlumatlar əvvəlki hesaba, yəni başqa hesabla daxil olunmazdan əvvəl burada istifadə olunan hesaba aiddir. Əvvəlki hesabla daxil olub onlara baxa və ya onları bu telefondan silə bilərsiniz.',
      deleteBodySignedOut:
        'Bu, {app} tətbiqinin bu telefonda saxladığı hər şeyi silir. Əvvəlki hesabda olanlar orada, serverlərimizdə qalır. Sonra tətbiq, ilk dəfə açdığınız kimi, yenidən başlayır.',
    },
    // RF-126 (Seima, 22 Dec 2026; batch 16 rows 4-5). NEEDS NATIVE REVIEW. No "məlumatlarınız" (a stranger may hold the
    // phone) and no "itə bilər" (lost, W3). Second sentence of `body` = the first of
    // `onboarding.storageError.body`. Its last sentence also ends `storageError`, `needsUpdate` and `phoneFull` (there
    // "Bu tətbiqi"): change them together.
    unreadable: {
      title: '{app} tətbiqi hazırda açılmır',
      body: 'Tətbiq bu telefonda saxlanılanları oxuya bilmədi. Yenidən cəhd edin və ya tətbiqi bağlayıb yenidən açın. Tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər.',
    },
    // RF-191. DRAFTS (Sulaman, 25 Dec 2026) for Seima. NEEDS NATIVE REVIEW; LEGAL until counsel.
    keyMissing: {
      title: 'Bu telefonda saxlanılanları açmaq mümkün deyil',
      body: 'Onlar kilidlidir və tətbiq bu kilidi açan açarı tapa bilmir. Yeni telefona keçəndən və ya telefonu ehtiyat nüsxədən bərpa edəndən sonra belə ola bilər. Köhnə telefonunuz hələ də sizdədirsə, əvvəlcə orada yoxlayın. Tətbiqdən burada istifadə etmək üçün əvvəldən başlamalısınız.',
      startOver: 'Əvvəldən başlayın',
      confirmTitle: 'Burada saxlanılanları silib əvvəldən başlamaq istəyirsiniz?',
      confirmBody: 'Bu, tətbiqin bu telefonda saxladığı hər şeyi silir. Bunu geri qaytarmaq mümkün deyil.',
      // The build where people can sign in. A blank line starts a new paragraph. The last one: MOB-006 (Seima, 31 Dec 2026;
      // batch 38 row 2).
      confirmBodyWithAccounts: 'Bu, tətbiqin bu telefonda saxladığı hər şeyi silir.\n\nHesabınız varsa, artıq orada olanlar serverlərimizdə qalır və hesabınıza daxil olub onları geri ala bilərsiniz. Hesabda saxlanılmayan hər şey itəcək. Bunu geri qaytarmaq mümkün deyil.\n\nSon vaxtlar sağlamlıq məlumatlarınızın silinməsini istəmisinizsə, hesabınıza daxil olandan sonra yoxlayın. Bu məlumatlar hələ də oradadırsa, onları yenidən silin.\n\nSon vaxtlar hesabınızın silinməsini istəmisinizsə, tətbiq bunun başa çatıb-çatmadığını sizə sonradan deyə bilməyəcək. Əmin olmaq üçün yeni bir şey əlavə etməzdən əvvəl əvvəlki üsulla daxil olun və hesabınızı yenidən silin. Hesab artıq silinibsə, daxil olanda yeni, boş hesab yaranacaq. Onu da silə bilərsiniz.',
      confirm: 'Silin və əvvəldən başlayın',
      wipeFailed: 'Bu telefonda saxlanılan məlumatların bir hissəsi hələ də buradadır. Silməni başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda məlumatları silməyə yenidən cəhd ediləcək.',
    },
    // MOB-006 (Seima, 31 Dec 2026; batch 38 row 1). NEEDS NATIVE REVIEW; LEGAL until counsel.
    damaged: {
      body: 'Tətbiq onları oxuya bilmir. Yenidən cəhd edə bilərsiniz, amma bunun kömək edəcəyi az ehtimaldır. Tətbiqdən burada istifadə etmək üçün əvvəldən başlamalısınız. Bu halda tətbiqin bu telefonda saxladıqları silinəcək. Hər hansı bir şey silinməzdən əvvəl sizdən bir daha soruşacağıq.',
    },
    // MOB-006 (Seima, 31 Dec 2026; batch 38 rows 3-6). NEEDS NATIVE REVIEW.
    needsUpdate: {
      title: '{app} tətbiqinin bu versiyası burada saxlanılanları aça bilmir',
      body: 'Tətbiq üçün yeniləmə olub-olmadığını yoxlayın. Varsa, onu quraşdırın və tətbiqi yenidən açın. Yoxdursa, daha sonra yenidən cəhd edin. Tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər.',
    },
    phoneFull: {
      title: 'Bu telefonda kifayət qədər boş yer yoxdur',
      body: '{app} tətbiqinin açılması üçün bir qədər boş yer lazımdır. Artıq lazım olmayan şeyləri, məsələn, köhnə videoları silin, sonra “Yenidən cəhd edin” düyməsinə toxunun. Bu tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər.',
    },
  },
  // F7 part 1: Seima's batch 13 drafts (14 Dec 2026) of Dr. Fatima's signed English (health-numbers ruling 8 and 11).
  // NEEDS NATIVE REVIEW, every line. Dr. Fatima checked the HW lines on 14 Dec (#331); the confirm sheet and safety
  // lines stay marked unchecked until the physician signs the English (back-translations in
  // docs/localisation/native-review-batch-13.md). No "norma", "hədəf", "yüksək", "aşağı" (G60); "üst/alt rəqəm" for the
  // two blood pressure numbers, because "aşağı təzyiq" also means low blood pressure. "Nəticə" = a reading (G13 note).
  // No ending on any placeholder: "{number} nəticəsinə", "{unit} vahidinə", "{emergencyNumber} nömrəsinə".
  healthNumbers: {
    // Batch 13 row 1. Not "{step}/{count}": a screen reader says "1/2" as a fraction ("bir bölü iki"). The same words as
    // `onboarding` `progressA11yLabel`.
    step: 'Addım {step}, cəmi {count}',
    entry: {
      bp: {
        title: 'Qan təzyiqi',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 3. Back-translation: "Top number (systolic)".
        top: 'Üst rəqəm (sistolik)',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 4. Back-translation: "Bottom number (diastolic)".
        bottom: 'Alt rəqəm (diastolik)',
      },
      sugar: {
        title: 'Qan şəkəri',
        which: 'Hansı analizdir?',
        hba1c: 'HbA1c',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 7. Back-translation: "Blood sugar on an empty stomach".
        fasting: 'Acqarına qan şəkəri',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 8. Back-translation: "Only HbA1c or a test given on an empty stomach is
        // taken into account here. Results measured after eating aren't used."
        helper: 'Burada yalnız HbA1c və ya acqarına verilən analiz nəzərə alınır. Yeməkdən sonra ölçülən nəticələr istifadə olunmur.',
      },
      chol: {
        title: 'Xolesterin',
        which: 'Hansı göstəricidir?',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 11. Abbreviation kept: the full AZ name has "aşağı" in it.
        ldl: 'LDL xolesterin',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 12. Back-translation: "Non-HDL cholesterol".
        nonHdl: 'Qeyri-HDL xolesterin',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 13. Back-translation: "Write the LDL or non-HDL value from your lab
        // report. Total cholesterol and HDL cholesterol aren't used."
        helper: 'Analiz cavabınızdakı LDL və ya qeyri-HDL göstəricisini yazın. Ümumi xolesterin və HDL xolesterin istifadə olunmur.',
      },
      unit: 'Ölçü vahidi',
      date: 'Ölçmə tarixi',
      save: 'Nəticəni yadda saxlayın',
      saved: 'Nəticə yadda saxlanıldı.',
    },
    check: {
      // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 18. Back-translation: "This doesn't look like a {number} reading. Check
      // the number and the unit of measurement."
      blocked: 'Bu, {number} nəticəsinə oxşamır. Rəqəmi və ölçü vahidini yoxlayın.',
      // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 19. Back-translation: "It seems this number is in {unit}."
      unit: 'Deyəsən, bu rəqəm {unit} vahidindədir.',
      unitButton: '{unit} vahidinə keçin',
      // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 21. Back-translation: "The top number must be bigger than the bottom
      // number. Check both of them."
      bpOrder: 'Üst rəqəm alt rəqəmdən böyük olmalıdır. Hər ikisini yoxlayın.',
      futureDate: 'Tarix gələcəkdə ola bilməz.',
      // HW-UNCHECKED (F7): DRAFT, batch 13 rows 23-26, confirm sheet; waits for the physician (ruling 11, open item 1).
      // Back-translations: "Check this reading" · "The reading you wrote: {value} {unit}. Is it right?" · "Yes, save
      // it" · "Change it".
      confirmTitle: 'Bu nəticəni yoxlayın',
      // HW-UNCHECKED (F7): batch 13 rows 23-26; waits for the physician.
      confirmBody: 'Yazdığınız nəticə: {value} {unit}. Düzdürmü?',
      // HW-UNCHECKED (F7): batch 13 rows 23-26; waits for the physician.
      confirmYes: 'Bəli, yadda saxlayın',
      // HW-UNCHECKED (F7): batch 13 rows 23-26; waits for the physician.
      confirmChange: 'Dəyişin',
    },
    // HW-UNCHECKED (F7): DRAFT, batch 13 rows 27-30, safety lines; wait for the physician (ruling 11, open item 1).
    // Back-translations: "If you feel unwell now, call the number {emergencyNumber}." · "Call: {emergencyNumber}" · "If
    // you have just measured it, rest for 5 minutes and measure again." · "If you have a question about this reading,
    // talk to your doctor." (G61). The call line and button follow `help.emergency.text` and `help.emergency.button`.
    safety: {
      urgent: 'İndi özünüzü pis hiss edirsinizsə, {emergencyNumber} nömrəsinə zəng edin.',
      callButton: 'Zəng edin: {emergencyNumber}',
      remeasure: 'İndicə ölçmüsünüzsə, 5 dəqiqə dincəlin və yenidən ölçün.',
      doctor: 'Bu nəticə ilə bağlı sualınız olsa, həkiminizlə danışın.',
    },
    needField: {
      // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 rows 31-32. Back-translations: "To continue, write the top number." · "To
      // continue, write the bottom number."
      top: 'Davam etmək üçün üst rəqəmi yazın.',
      bottom: 'Davam etmək üçün alt rəqəmi yazın.',
      value: 'Davam etmək üçün rəqəmi yazın.',
      type: 'Davam etmək üçün analizin növünü seçin.',
      unit: 'Davam etmək üçün ölçü vahidini seçin.',
      date: 'Davam etmək üçün tarixi seçin.',
    },
    // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 37. Back-translation: "To save, choose an answer."
    needAnswer: 'Yadda saxlamaq üçün cavab seçin.',
    nextField: 'Növbəti xana',
    when: {
      value: '{when} · Dəyişin',
      otherDay: 'Başqa gün',
      // The calendar (2d). The three A11y texts are read aloud only.
      year: 'İl',
      month: 'Ay',
      previousMonthA11y: 'Əvvəlki ay',
      nextMonthA11y: 'Növbəti ay',
      chooseMonthA11y: '{month}. Ay və il seçin',
    },
    // Read aloud only (batch 13 rows 40-44): how a nurse would say the unit is the reviewer's question.
    unitA11y: {
      percent: 'faiz',
      mmolPerMol: 'millimol bölü mol',
      mmolPerL: 'millimol bölü litr',
      mgPerDl: 'milliqram bölü desilitr',
      mmHg: 'millimetr civə sütunu',
    },
    // The same words as `focusDetail.saveError`, which has the same English.
    saveError: 'Yadda saxlamaq alınmadı. Yenidən cəhd edin.',
    discard: {
      title: 'Bu nəticə yadda saxlanılmasın?',
      keep: 'Dəyişməyə davam edin',
      confirm: 'Saxlamayın',
    },
    // Past readings, change and delete (2c), from batch 13, section 6. `list.helper` is new: Dr. Fatima approved its
    // meaning, 27 Dec 2026. NEEDS NATIVE REVIEW (batch 29).
    list: {
      fromLab: 'Analiz cavabından',
      helper: 'Hər göstərici üzrə ən yeni nəticəniz son 12 ayda ölçülübsə və onun həkiminizin dediyi aralıqda olduğunu özünüz bildirmisinizsə, balınızda nəzərə alınır. Bütün nəticələriniz burada saxlanılır.',
      // Blood pressure from the health app (2b). Meaning approved by Dr. Fatima, 27 Dec 2026. NEEDS NATIVE REVIEW (batch 30).
      helperHealthApp: 'Hər göstərici üzrə yalnız sualına cavab verdiyiniz ən yeni nəticə balınızda nəzərə alına bilər. O, son 12 ayda ölçülübsə və həkiminizin dediyi aralıqda olduğunu bildirmisinizsə, nəzərə alınır. Cavab verdiyiniz nəticələr burada saxlanılır. Başqa bir sağlamlıq tətbiqindən gələn nəticə üzrə suala cavab verməmisinizsə, daha yeni nəticə onu əvəz edir.',
      fromHealthApp: 'Başqa bir sağlamlıq tətbiqindən',
      notAnswered: 'Bu sual hələ cavablanmayıb, ona görə nəticə balınızda nəzərə alınmır.',
      numbersElsewhere: 'Rəqəmlər bu telefonda yoxdur. Onlar yalnız məlumatı oxuyan telefonda saxlanılır.',
      showOlder: 'Köhnələri göstərin',
      loadError: 'Nəticələrinizi yükləmək mümkün olmadı. Yenidən cəhd edin.',
    },
    // The page of a blood pressure from the health app (7.1). Beside every number, the same words.
    // Meaning approved by Dr. Fatima, 27 Dec 2026. NEEDS NATIVE REVIEW (batch 30).
    imported: {
      notChecked: 'Tətbiq bu rəqəmləri yoxlamır və onlarla bağlı sizə xəbərdarlıq etmir.',
    },
    // Meaning approved by Dr. Fatima, 27 Dec 2026. NEEDS NATIVE REVIEW (batch 30).
    sugar: {
      leaveOut: 'Qan şəkəri balımda nəzərə alınmasın',
      leaveOutHelper: 'Onda balınız qan şəkəri olmadan hesablanır.',
      leftOut: 'Seçiminizə görə balınızda nəzərə alınmır',
      addBack: 'Yenidən nəzərə alınsın',
    },
    a11y: {
      bp: 'üst {top}, alt {bottom}',
    },
    edit: {
      title: 'Nəticəni dəyişin',
      delete: 'Bu nəticəni silin',
      discardTitle: 'Dəyişikliklər yadda saxlanılmasın?',
      gone: 'Bu nəticə silinib.',
    },
    delete: {
      title: 'Bu nəticə silinsin?',
      body: 'Bu nəticə bütün telefonlarınızdan silinəcək. Balınız dəyişə bilər.',
      // Meaning approved by Dr. Fatima, 31 Dec 2026. NEEDS NATIVE REVIEW (batch 30).
      bodyHealthApp: 'Bu nəticə bütün telefonlarınızda bu tətbiqdən silinəcək. Gəldiyi sağlamlıq tətbiqindən isə silinmir. Adətən o, bu tətbiqə bir daha qayıtmır. Qayıtsa, onu yenidən silə bilərsiniz. Balınız dəyişə bilər.',
      keep: 'Saxlayın',
      confirm: 'Silin',
    },
    deletedToast: 'Nəticə silindi.',
  },
  settings: {
    // The row in Me and the page title. NEEDS NATIVE REVIEW.
    connectedData: 'Qoşulmuş məlumatlar',
    // NEEDS NATIVE REVIEW (batch 27, step 1).
    units: {
      weight: 'Çəki',
      length: 'Boy və bel ölçüsü',
      ftIn: 'fut və düym',
      ft: 'fut',
      feetInches: '{feet}\u00A0fut {inches}\u00A0düym',
      kgA11y: 'kiloqram',
      lbA11y: 'funt',
      cmA11y: 'santimetr',
      ftA11y: 'fut',
      ftInA11y: 'fut və düym',
      inA11y: 'düym',
    },
    // Language (step 1, 1c). Seima, 26 Dec 2026, step1-strings.md rows 34 and 36. NEEDS NATIVE REVIEW (batch 27).
    language: {
      heading: 'Dil',
      buttonA11y: 'Dil: {language}',
      title: 'Dil və ölçü vahidləri',
      summary: '{language} · {weightUnit} · {lengthUnit}',
    },
    // Me → Extras, and the card of a past week. Meaning checked by Dr. Fatima, 2 Jan 2027, for team builds. NEEDS NATIVE REVIEW (batch 53).
    extras: {
      title: 'Xırda vərdişlər',
      everyDay: 'Xırda vərdişlər hər gün göstərilsin',
      helper: 'Söndürülü olanda onlar bazar günləri görünür.',
    },
    notifications: {
      // Seima's batch 1 row 158 (NEEDS NATIVE REVIEW; recheck against the signed English, F7 test plan NH-09).
      showDetails: 'Bildirişlərdə təfərrüatları göstərmək',
      // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 49 (EN signed 12 Dec 2026, notifications.md item 6).
      // Back-translation: "In both cases your notifications stay neutral. Nothing related to your health appears on your
      // lock screen."
      detailsHelper: 'Hər iki halda bildirişləriniz neytral qalır. Kilid ekranınızda sağlamlığınızla bağlı heç nə görünmür.',
      // Me → Notifications (step 1, 1d). Seima, 26 Dec 2026, step1-strings.md rows 16-33; `review.timeHelper` batch 8 row 4; the
      // paths batch 2 rows 294 and 295. NEEDS NATIVE REVIEW (batch 27).
      title: 'Bildirişlər',
      summaryCheckIn: 'Gündəlik qeyd: {time}',
      summaryReview: 'İcmal: {day}',
      summarySeparator: ' · ',
      summaryOff: 'Xatırlatmalar söndürülüb',
      time: 'Vaxt',
      quietHours: '{from} ilə {to} arası xatırlatma göndərilmir. Gündəlik qeyd vaxtını bu aralıqda seçmisinizsə, onun xatırlatması gəlir.',
      askBody: 'Xatırlatmaların bu telefonda görünməsi üçün icazəniz lazımdır.',
      turnOn: 'Açın',
      blockedTitle: 'Telefonunuzun ayarlarında xatırlatmalar söndürülüb',
      iosPath: 'Settings (Ayarlar) → Apps (Tətbiqlər) → {appIcon} → Notifications (Bildirişlər)',
      androidPath: 'Ayarlar → Tətbiqlər → {appIcon} → Bildirişlər',
      // Read in place of each arrow in the paths. Seima, 26 Dec 2026. NEEDS NATIVE REVIEW (batch 27).
      pathArrowA11y: ', sonra ',
      checkIn: {
        heading: 'Gündəlik qeyd',
        switch: 'Gündəlik qeyd xatırlatması',
        timeA11y: 'Gündəlik qeyd vaxtı, {time}',
      },
      review: {
        heading: 'Həftəlik icmal',
        day: 'İcmal günü',
        switch: 'Həftəlik icmal xatırlatması',
        timeA11y: 'İcmal vaxtı, {time}',
        nextOn: 'Növbəti icmalınız: {date}.',
        scoreOff: 'Balınız söndürülü olanda həftəlik icmal da olmur.',
        scorePaused: 'Balınız müvəqqəti dayandırılıb. Bu müddətdə həftəlik icmal da olmur.',
        timeHelper: '{from} ilə {to} arası istənilən vaxt',
      },
    },
    // Help and contact (step 1, 1f). Seima, 26 Dec 2026, step1-strings.md 11. NEEDS NATIVE REVIEW (batch 28).
    help: {
      title: 'Kömək və əlaqə',
      beforeEmail: 'Bizə e-poçt göndərsəniz, mümkünsə, sağlamlığınızla bağlı təfərrüatları yazmayın. Tibbi məsləhət verə bilmirik, məktubunuz isə elə həmin gün oxunmaya bilər. Sizə indi kömək lazımdırsa, “Kömək lazımdır?” bölməsini açın.',
      copyAddress: 'Ünvanı kopyalayın',
      addressCopied: 'Ünvan kopyalandı',
      noEmailApp: 'E-poçt tətbiqi açılmadı. Ünvanı kopyalaya bilərsiniz.',
      privacyPolicy: 'Məxfilik siyasəti',
      terms: 'İstifadə şərtləri',
      appVersion: 'Tətbiq versiyası: {version}',
    },
  },
  // Me → Connected data. Seima, 27 Dec 2026, step2-connected-data-strings.md 1. Meaning checked by Dr. Fatima the same day.
  // NEEDS NATIVE REVIEW.
  connectedData: {
    latest: 'Son məlumat: {date}',
    today: 'bu gün',
    yesterday: 'dünən',
    latestA11y: '{item}, son məlumat: {date}',
    nothingRecent: 'Son 30 gün üçün məlumat tapılmadı.',
    nothingYet: 'Hələ məlumat gəlməyib.',
    found: '{healthApp} tətbiqində tapılıb.',
    offInHealthConnect: 'Health Connect tətbiqində bağlıdır',
    savedStays: 'Hər hansı məlumat növünü söndürsəniz, tətbiq onu daha oxumur. Tətbiqin yadda saxlamadığı məlumatlar, məsələn, addımlarınız artıq göstərilmir. Artıq yadda saxlanılanlar qalır, amma son günlərdəki ballarınız dəyişə bilər.',
    savedDelete: 'Yadda saxlanılanları silmək üçün Profil → Məxfilik və məlumatlar → Sağlamlıq məlumatlarınızı silin bölməsini açın. Bu, yalnız bir məlumat növünü yox, bütün sağlamlıq məlumatlarınızı silir. Doğum iliniz, cinsiniz və boyunuz kimi bəzi məlumatlar isə qalır. Nələrin qalacağını tətbiq silməzdən əvvəl sizə göstərir.',
    help: '{app} tətbiqinin nələri oxuya biləcəyini seçin',
    helpStep1: 'Health tətbiqini açın (ağ fonda qırmızı ürək nişanı).',
    helpStep2: 'Yuxarıdakı şəklinizə və ya adınızın baş hərflərinə toxunun.',
    helpStep3: '“Apps” (Tətbiqlər) bölməsinə, sonra {appIcon} tətbiqinə toxunun.',
    helpStep4: 'Məlumat növlərini açın və ya söndürün.',
    item: {
      steps: 'Addımlar',
      sleep: 'Yuxu',
      workouts: 'Məşqlər',
      workoutsHealthConnect: 'Məşqlər',
      weight: 'Çəki',
      height: 'Boy',
    },
  },
  // RF-154 (permissions 7.1): Health Connect refused twice, so Android may no longer show its prompt.
  // HW checked by Dr. Fatima 23 Dec 2026. NEEDS NATIVE REVIEW. Back-translations: native-review-batch-20.md.
  permissions: {
    hc: {
      cancelledTwiceTitle: 'Health Connect tətbiqində icazəni açın',
      cancelledTwiceBody: 'Addım və yuxu məlumatlarınızı qoşmaq üçün Health Connect tətbiqini açın və {appIcon} tətbiqinə icazə verin.',
      open: 'Health Connect tətbiqini açın',
    },
  },
  // Seima's batch 8 rows 1-3 (applied 6 Dec 2026, RF-46). EN signed by Dr. Fatima, 4 Dec (self-harm-sheet rulings
  // 5.1); she checks the AZ before the batch goes out. NEEDS NATIVE REVIEW. Lock screen: neutral, at most 65 characters,
  // one full sentence. The weekly line avoids "bu həftə": the review can come on a Monday.
  notifications: {
    checkIn: { body: 'Hazır olanda gündəlik qeydinizi doldura bilərsiniz.' },
    weeklyReview: { body: 'Həftənizə nəzər salmaq üçün icmalınız hazırdır.' },
    channel: { reminders: 'Xatırlatmalar' },
  },
}
