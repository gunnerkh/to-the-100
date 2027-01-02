import type { TranslationResource } from '../types'

// NEEDS NATIVE REVIEW: proposals from Seima, not yet checked by a native Japanese speaker.
export const ja: TranslationResource = {
  app: {
    name: '{app}',
  },
  tabs: {
    home: 'ホーム',
    progress: 'あゆみ',
    family: '家族',
    me: 'マイページ',
    // NEEDS NATIVE REVIEW: Sulaman's draft for the iOS screen-reader tab label.
    a11y: {
      label: '{label}、タブ、{count}個中{position}個目',
      // RF-110 (Seima, 22 Dec 2026; batch 17 rows 1-2). 「新着あり」 = something new has arrived.
      labelNew: '{label}、新着あり、タブ、{count}個中{position}個目',
      labelNewAndroid: '{label}、新着あり',
    },
  },
  // NEEDS NATIVE REVIEW: `common`, `term`, `checkIn`, `home`, `help` and `onboarding` below. Glossary terms (G-numbers) use the
  // glossary's proposed Japanese; every other line is Sulaman's draft for Seima and a native reviewer.
  // Not final. Lines marked LEGAL also need counsel; lines marked HW also need Dr. Fatima.
  common: {
    continue: '次へ',
    skip: 'スキップ',
    notNow: 'あとで',
    looksRight: '合っています',
    whyWeAsk: 'おたずねする理由',
    yes: 'はい',
    no: 'いいえ',
    notSure: 'わかりません',
    readMore: '詳しく見る',
    saved: '保存しました',
    pickTime: '時間を選ぶ',
    makeItMyFocus: '今週の目標にする',
    back: '戻る',
    tryAgain: 'もう一度試す',
    actionError: '完了できませんでした。インターネット接続を確認してから、もう一度お試しください。',
    loading: '読み込み中…',
    close: '閉じる',
    // Seima, 1 Dec 2026 (inventory 607, G106; needs native review): the system dialog word in Japanese
    ok: 'OK',
    done: '完了',
    changesSaved: '変更を保存しました。',
    clear: '消す',
    // RF-60, Seima 17 Dec 2026: NEEDS NATIVE REVIEW (batch 15). Same pattern as the other save errors.
    saveError: '保存できませんでした。もう一度お試しください。',
    // RF-250, Seima 1 Jan 2027. Meaning approved by Dr. Fatima, 1 Jan 2027. NEEDS NATIVE REVIEW (batch 34).
    notSaved: {
      healthOff: '健康情報の利用がオフになっているため、保存できませんでした。',
      agreementNeeded: '保存できませんでした。先に、健康情報の同意文にお答えください。',
      updateFirst: '保存できませんでした。先にアプリを更新してから、健康情報の同意文にお答えください。',
    },
    // NEEDS NATIVE REVIEW (batch 27, step 1).
    save: '保存',
    // NEEDS NATIVE REVIEW: Sulaman's draft for F7 entry, from the words already used for these elsewhere in this file.
    next: '次へ',
    today: '今日',
    yesterday: '昨日',
    stepper: {
      decrease: '減らす：{label}',
      increase: '増やす：{label}',
      notSet: '未設定',
    },
  },
  term: {
    pillar: {
      activity: '活動量',
      fitness: '体力と筋力',
      sleep: '睡眠',
      body: '体格',
      food: '食事',
      smokeFree: 'たばこなし',
      alcohol: 'お酒',
      mood: '気分',
      familyFriends: '家族・友人',
      purpose: '生きがい',
      healthNumbers: '健康の数値',
    },
    level: {
      gettingStarted: 'これから',
      good: '順調',
      great: 'とても順調',
    },
    mood: {
      veryLow: 'とてもつらい',
      low: '少しつらい',
      okay: 'ふつう',
      happy: '元気',
      veryHappy: 'とても元気',
      question: '今日の気分はいかがですか？',
    },
  },
  // NEEDS NATIVE REVIEW: Seima's drafts (PR #43) where she has a row, Sulaman's drafts for the rest.
  checkIn: {
    sheet: {
      title: '今日のチェック',
      closeA11yLabel: '今日のチェックを閉じる',
    },
    progress: '{total}問中{answered}問に回答済み',
    progressA11yLabel: '{total}問中{answered}問に回答済み',
    nothingAnswered: 'どれか1問に答えると保存されます。あとで答える場合は閉じてください。',
    saveError: '最後の回答を保存できませんでした。もう一度お試しください。',
    loadError: '今日のチェックを開けませんでした。もう一度お試しください。',
    editHint: '明日の朝まで変更できます。',
    editHintMorning: '{time}まで変更できます。',
    clearA11yLabel: '{card}の回答を消す',
    cardName: {
      sleep: '睡眠',
      mood: '気分',
      drinks: 'お酒',
      food: '食事',
      smokeFree: 'たばこ',
    },
    dayTag: {
      yesterday: '昨日・{date}',
    },
    sleep: {
      title: '昨夜の睡眠',
      confirm: 'だいたい{start}から{end}まで寝ていましたか？',
      confirmed: '{start}から{end}まで睡眠',
      change: '変更する',
      fellAsleep: '寝た時間',
      wokeUp: '起きた時間',
      rested: 'どのくらい疲れがとれていますか？',
      rested1: 'とても疲れている',
      rested2: '疲れている',
      rested3: 'ふつう',
      rested4: 'すっきり',
      rested5: 'とてもすっきり',
    },
    mood: {
      affectingQuestion: '気分に影響していることは？',
      work: '仕事',
      sleep: '睡眠',
      family: '家族',
      health: '体調',
      money: 'お金',
      other: 'その他',
    },
    drinks: {
      title: '今日のお酒',
      titleYesterday: '昨日のお酒',
      none: 'なし',
      threeOrMore: '3ドリンク以上',
      // HW: every "1 drink" size is 10 g of pure alcohol (glossary G52). Meaning approved by Dr. Fatima, 27 Dec
      // 2026 (step2-alcohol-strings.md 3). NEEDS NATIVE REVIEW: this text, both lists and `strongerDrinks`.
      helper: '1ドリンクの目安は、ビール250ml、日本酒80ml、焼酎（25%）50mlのいずれかです。',
      countLabel: 'ドリンク数',
      voiceA11yLabel: 'お酒を声で記録',
      fromLogs: '記録から：約{count, plural, other {#ドリンク}}',
      sizesLink: 'お酒の量の目安を見る',
      oneDrinkTitle: '1ドリンク（純アルコール約10g）',
      // HW: 10 g each (glossary G52). One size per line, "|" between the drink and its amount: the app never shows the "|"
      // (alcohol-questions.md 5). Each language has its own drinks, so the lists have different lengths.
      oneDrinkExamples: 'ビール（5%） | 250ml\n日本酒（15%） | 80ml\n焼酎（25%） | 50ml\nウイスキー（40%） | 30ml（シングル）\nワイン（12%） | 100ml',
      containersTitle: 'よくある量',
      containerCounts: '缶ビール（350ml） | 約1.4ドリンク\n缶ビール（500ml） | 約2ドリンク\n日本酒1合（180ml） | 約2ドリンク\n缶チューハイ（5%、350ml） | 約1.4ドリンク\n缶チューハイ（7%、350ml） | 約2ドリンク\n缶チューハイ（9%、350ml） | 約2.5ドリンク\nグラスワイン（150ml） | 約1.4ドリンク',
      strongerDrinks: 'アルコール度数が高いお酒ほど、ドリンク数は多くなります。カクテルは、1杯で1ドリンクを超えることがあります。',
    },
    food: {
      question: '今日は何を食べましたか？',
      questionYesterday: '昨日は何を食べましたか？',
      vegetables: '野菜',
      fruit: '果物',
      wholeGrains: '玄米・雑穀など',
      beansSoy: '豆・大豆製品',
      nutsSeeds: 'ナッツ・ごまなど',
      fish: '魚介類',
      // HW: only the oils the score counts (scoring spec 6.2), never "any plant oil". Dr. Fatima, 2 Jan 2027.
      healthyOils: 'オリーブ油・なたね油・ごま油',
      noneOfThese: 'どれも食べていない',
      limitQuestion: '今日、この中に当てはまるものはありましたか？',
      limitQuestionYesterday: '昨日、この中に当てはまるものはありましたか？',
      limitHelper: 'ハム・ソーセージ、甘い飲み物、揚げ物やファストフード、甘いお菓子や菓子パン、塩分の多いもの',
      processedMeat: 'ハム・ソーセージ',
      sugaryDrinks: '甘い飲み物',
      friedFast: '揚げ物・ファストフード',
      sweets: '甘いお菓子・菓子パン',
      verySalty: '塩分の多いもの',
      limitPick: '当てはまるものを選んでください。',
      snapOrSay: '写真か声で記録',
      fromPhotos: '記録した食事から',
    },
    smokeFree: {
      question: '今日はたばこを吸わずに過ごせましたか？',
      questionYesterday: '昨日はたばこを吸わずに過ごせましたか？',
      slipped: '少し吸いました',
      slippedReply: '大丈夫です。たばこを吸わなかった日は、ちゃんと記録に残っています。',
      // Seima, 2 Dec 2026 (quit-plan 12.5; glossary G107, G108; needs native review). 電子たばこ only, never
      // 加熱式たばこ (that is tobacco, smoker flow). 「少し吸いました」 (G55) covers vaping too.
      questionVape: '今日は電子たばこを吸わずに過ごせましたか？',
      questionVapeYesterday: '昨日は電子たばこを吸わずに過ごせましたか？',
      slippedReplyVape: '大丈夫です。電子たばこを吸わなかった日は、ちゃんと記録に残っています。',
    },
    extras: {
      question: '今日はほかに何かしましたか？',
      // Not "hədəf" in AZ: reserved for focus (glossary G41)
      water: '水分補給',
      sunscreen: '日焼け止め',
      outdoors: '外で過ごす時間',
      sauna: 'サウナ・温泉',
      mindful: '心を落ち着ける時間',
      hobby: '趣味の時間',
      // Something new or out of the ordinary that day, not dangerous and not a long journey. Meaning checked by Dr. Fatima, 2 Jan 2027, for team builds. NEEDS NATIVE REVIEW (batch 53).
      adventures: '小さな冒険',
    },
  },
  // NEEDS NATIVE REVIEW. Home keys after doneMessage are Sulaman's drafts from the glossary (G02, G06-G08, G20-G27,
  // G40, G41, G46, G47, G53, G76) for Seima. Need help follows need-help.md 7.1 drafts.
  // NEEDS NATIVE REVIEW: `snap` and `ai` are Sulaman's drafts (glossary G47-G50, G89, G90 where they exist) for Seima
  // and a native reviewer.
  snap: {
    screen: {
      title: "写真か声で記録",
      intro: "食べ物はAIが読み取ります。内容はご自身でご確認ください。",
    },
    takePhoto: "写真を撮る",
    sayIt: "声で入力",
    chooseFoodsInstead: "自分で食べ物を選ぶ",
    chooseFoods: "食べ物を選ぶ",
    gallery: "写真を選ぶ",
    close: "閉じる",
    checking: "お待ちください…",
    offline: {
      button: "インターネット接続が必要です",
      line: "写真と声での記録にはインターネット接続が必要です。食べ物はタップで選べます。",
      a11yLabel: "{label}。インターネット接続が必要です。現在使えません。",
    },
    // New (Gunduz): Seima to confirm.
    unavailable: {
      line: "写真と声での記録は、この端末ではまだ使えません。食べ物はタップで選べます。",
    },
    cameraOff: {
      title: "カメラへのアクセスがオフです",
      body: "代わりに、アルバムから写真を選ぶか、食べ物を選んで記録できます。カメラを使うには、スマートフォンの設定でオンにしてください。",
      gallery: "アルバムから選ぶ",
      openSettings: "設定を開く",
      iosPath: "設定 → アプリ → {appIcon} → カメラ",
      androidPath: "設定 → アプリ → {appIcon} → 権限 → カメラ",
    },
    voice: {
      title: "声で入力",
      // NEEDS NATIVE REVIEW (batch 33): the next three.
      prompt: "食べたもの、飲んだものを教えてください",
      examples: "例：「味噌汁とご飯」・「バナナとナッツ、牛乳1杯」",
      fieldLabel: "食べたもの、飲んだもの",
      hint: "キーボードのマイクをタップして話してください。話した言葉が文字になります。",
      empty: "まず話すか、入力してください。",
    },
    reading: {
      photo: "食事を読み取っています…",
      voice: "話した内容を読み取っています…",
      slow: "まだ読み取っています。あと数秒かかることがあります。",
      cancel: "キャンセル",
    },
    title: {
      meal: "食事の内容",
      drink: "飲み物の内容",
      voice: "話した内容",
    },
    aiTag: "AI",
    aiLabel: "AIが読み取りました。内容が正しいかご確認ください。",
    checkLine: "確認が必要な項目：{count, plural, other {#件}}",
    photoDeleted: "写真は読み取り後に削除されました。",
    photoA11yLabel: "読み取った写真",
    transcript: "「{text}」",
    section: {
      food: "食べ物",
      drinks: "飲み物",
      activity: "活動",
      people: "人と過ごした時間",
    },
    item: {
      countsAs: "{groups}",
      groupSeparator: "・",
      noGroup: "食品グループなし",
      unsure: "はっきりしません・ご確認ください",
      unsureA11y: "はっきりしません。ご確認ください",
      change: "変更",
      changeA11yLabel: "{name}を変更",
      remove: "削除",
      removeA11yLabel: "{name}を削除",
      removed: "{name}を削除しました",
      undo: "元に戻す",
      undoA11yLabel: "{name}を元に戻す",
      minutes: "{count, plural, other {#分}}",
      minutesUnknown: "時間の指定なし",
    },
    drink: {
      times: "{kind} × {count}杯",
      size: "{ml} ml",
      sizeEach: "各{ml} ml",
      line: "{size}・約{count, plural, other {#ドリンク}}",
    },
    drinkKind: {
      water: "水",
      tea: "お茶",
      coffee: "コーヒー",
      milkOrAyran: "牛乳・アイラン",
      fruitJuice: "ジュース",
      sugaryDrink: "甘い飲み物",
      dietSoftDrink: "無糖の炭酸飲料",
      beer: "ビール",
      wine: "ワイン",
      spirits: "ウイスキーなどの蒸留酒",
      sake: "日本酒",
      shochu: "焼酎",
      chuhaiOrHighball: "チューハイ・ハイボール",
      otherAlcohol: "その他のお酒",
    },
    activityKind: {
      walk: "散歩",
      cycling: "自転車",
      housework: "家事",
      gardening: "庭仕事",
      swimming: "水泳",
      strength: "筋力トレーニング",
      other: "その他",
    },
    people: {
      family: "家族と",
      friends: "友人と",
      call: "電話で",
    },
    add: {
      button: "項目を追加",
      title: "項目を追加",
      fieldLabel: "入力する",
      placeholder: "例：味噌汁、サラダ、お茶",
      suggestions: "候補",
      countsAs: "食品グループ",
      add: "追加",
      needsName: "まず名前を入力してください。",
    },
    edit: {
      title: "項目を変更",
      drinkTitle: "飲み物を変更",
      name: "名前",
      countsAs: "食品グループ",
      anyOfThese: "この中にありますか？",
      done: "完了",
      removeItem: "この項目を削除",
      kind: "種類",
      notAlcohol: "お酒ではない",
      size: "量",
      otherSize: "その他の量",
      otherSizeLabel: "量（ml）",
      strength: "度数",
      strengthNotSure: "わかりません",
      howMany: "杯数",
      total: "約{count, plural, other {#ドリンク}}",
      activity: "活動",
      minutes: "分",
      who: "誰と",
      percent: "{value}%",
    },
    empty: "保存する項目がありません。項目を追加するか、閉じて破棄してください。",
    retake: "撮り直す",
    sayAgain: "もう一度話す",
    error: {
      dropped: "接続が切れたため、読み取れませんでした。何も保存されていません。",
      voice: "うまく聞き取れませんでした。もう一度話すか、入力してください。",
      typeIt: "入力する",
      notCounted: "これは今日のAI記録の回数に含まれません。",
      saveFailed: "保存できませんでした。もう一度お試しください。",
    },
    discard: {
      title: "この記録を破棄しますか？",
      bodyPhoto: "この写真の内容は何も保存されません。",
      bodyVoice: "この内容は何も保存されません。",
      yes: "破棄する",
      no: "確認を続ける",
    },
    saved: "今日の記録に保存しました。",
    // NEEDS NATIVE REVIEW (batch 33): the next two.
    leftOut: "活動や、人と過ごした時間はまだ保存できないため、含めていません。",
    nothingToSave: "食品グループに当てはまるものが見つからなかったため、保存するものがありませんでした。違っている場合は、項目を変更するか、追加してください。",
    // Needs native review (batch 25).
    notSaved: "先ほどの記録を保存できませんでした。もう一度記録できます。",
    limit: {
      trial: "Plusは最初の1か月無料です。",
      seePlus: "Plusを見る",
    },
  },
  ai: {
    limit: {
      freeReached: "今日のAI記録{count}回分を使い切りました。食べ物はタップで選べます。",
      fairUseReached: "今日はたくさん記録しました。写真と声での記録は明日また使えます。食べ物はタップで選べます。",
    },
    read: {
      couldNotRead: "この写真を読み取れませんでした。明るい場所でもう一度撮るか、食べ物を選んでください。",
      nothingFound: "この写真に食べ物や飲み物は見つかりませんでした。",
    },
  },
  home: {
    // NEEDS NATIVE REVIEW (batch 27, step 1).
    areasToAdd: {
      title: '追加できる項目・あと{count}つ',
    },
    todayTitle: '今日',
    checkInLabel: '今日のチェック',
    questions: '{count, plural, other {#問}}',
    questionsLeft: '{count, plural, other {残り#問}}',
    checkInDone: '完了',
    checkInRowA11yLabel: '今日のチェック、{value}',
    checkInDoneA11yLabel: '今日のチェック、完了。回答を変更する',
    startCheckIn: 'チェックをはじめる',
    finishCheckIn: 'チェックの続きをする',
    doneMessage: '今日はすべて完了です。また明日。',
    greeting: {
      morning: 'おはようございます',
      afternoon: 'こんにちは',
      evening: 'こんばんは',
      welcomeBack: 'おかえりなさい',
    },
    offline: 'オフライン・接続後に反映します',
    score: {
      label: 'スコア',
      outOf100: '/ 100',
      ringTotal: '/ {total}',
      building: 'スコアを準備中・あと{missing, plural, other {#項目}}を追加',
      // Home's card: what can add areas, with no number to reach. `building` stays for the weekly review and Why your
      // score moved. NEEDS NATIVE REVIEW: Seima's draft (25 Dec 2026).
      buildingHome: 'スコアを準備中・今日のチェックや週のふりかえりで、項目が増えることがあります',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      buildingMeasured: 'スコアを準備中・{total}項目中{count}項目を記録済み',
      baseline: 'はじめの1週間・{day}日目（{total}日中）',
      waiting: {
        sat: 'はじめての比較は、土曜日のふりかえりのあとです',
        sun: 'はじめての比較は、日曜日のふりかえりのあとです',
        mon: 'はじめての比較は、月曜日のふりかえりのあとです',
      },
      updated: 'スコアの計算方法を更新しました',
      seeWhatChanged: '変更点を見る',
      trendUp: '先週より{count}点アップ',
      trendSame: '先週と同じ',
      trendDown: '先週より{count}点ダウン',
      seeWhy: '理由を見る',
      off: 'スコアはオフです・オンにする',
      // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "The score is paused · See
      // the reason"
      paused: 'スコアは一時停止しています・理由を見る',
      areas: '{total}項目中{count}項目・スコアのしくみ',
      howItWorks: 'スコアのしくみ',
      loadingA11yLabel: 'スコアを読み込んでいます',
      a11y: {
        number: 'スコア、100点中{score}点。',
        baseline: 'はじめの1週間、{day}日目（{total}日中）。',
        waiting: {
          sat: 'はじめての比較は、土曜日のふりかえりのあとです。',
          sun: 'はじめての比較は、日曜日のふりかえりのあとです。',
          mon: 'はじめての比較は、月曜日のふりかえりのあとです。',
        },
        updated: 'スコアの計算方法を更新しました。',
        trendUp: '先週より{count}点アップ。',
        trendSame: '先週と同じ。',
        trendDown: '先週より{count}点ダウン。',
        areas: '{total}項目中{count}項目を記録済み。',
        building:
          'スコアはまだ表示されません。{total}項目中{count}項目を記録済み。あと{missing, plural, other {#項目}}を追加するとスコアが表示されます。',
        // NEEDS NATIVE REVIEW: Seima's draft (25 Dec 2026). `buildingHomeNone` (0 areas): the same without the count sentence.
        buildingHome:
          'スコアはまだ表示されません。{total}項目中{count}項目を記録済み。今日のチェックや週のふりかえりで、項目が増えることがあります。',
        buildingHomeNone: 'スコアはまだ表示されません。今日のチェックや週のふりかえりで、項目が増えることがあります。',
        // NEEDS NATIVE REVIEW (batch 27, step 1).
        buildingMeasured: 'スコアはまだ表示されません。{total}項目中{count}項目を記録済み。',
        buildingMeasuredNone: 'スコアはまだ表示されません。',
        off: 'スコアはオフです。オンにする',
        // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "Your score is
        // paused. See the reason"
        paused: 'スコアは一時停止しています。理由を見る',
      },
    },
    review: {
      card: '週のふりかえりの準備ができました・約1分',
      a11yLabel: '週のふりかえりの準備ができました。約1分',
      finish: '週のふりかえりを終える',
    },
    sleepLabel: '睡眠',
    sleepValue: '{hours}時間{minutes}分',
    sleepConfirm: '今日のチェックで確認',
    stepsLabel: '歩数',
    stepsValue: '{steps} / {goal}',
    stepsNotInYet: 'まだ届いていません',
    stepsNoData: '歩数データがありません',
    checkSettings: '設定を確認',
    rowA11yLabel: '{label}、{value}',
    // The badges (home-and-pillars.md, "Extras: badges and the setting"). Meaning checked by Dr. Fatima, 2 Jan 2027, for team builds. NEEDS NATIVE REVIEW (batch 53).
    extras: {
      title: '直近7日のちょっといい習慣',
    },
    snapOrSay: '写真か声で記録',
    focus: {
      title: '今週の目標・{area}',
      titleNone: '今週の目標',
      // `target` is a plural to match English (Japanese has only `other`). Seima, 1 Dec 2026.
      days: '{target, plural, other {#日中{done}日}}',
      startsToday: '{target, plural, other {#日中{done}日・今日から}}',
      reached: '{target, plural, other {#日中{done}日・今週は達成}}',
      startsTomorrow: '明日から',
      pick: '今週の小さな一歩を選びましょう。',
      choose: '目標を選ぶ',
      change: '目標を変更する',
      a11yLabel: '今週の目標、{area}。{progress}。',
    },
    // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW. The text adds 「さん」, so {name} must not contain it.
    family: {
      update: '{name}さん・{items}',
      cheer: '{name}さんから応援が届きました：{cheer}',
      heart: '{name}さんからハートが届きました',
      seeBuddies: '仲間を見る',
      opensA11yHint: '「家族」を開きます',
    },
    areas: {
      title: '項目',
      group: {
        physical: 'からだ',
        dailyHabits: '毎日の習慣',
        mindPeople: 'こころとつながり',
      },
      levelA11yLabel: '{area}、{level}',
      notAddedA11yLabel: '{area}、まだ追加していません',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      notMeasuredA11yLabel: '{area}、まだスコアに入っていません',
      // NEEDS NATIVE REVIEW (batch 37).
      notMeasuredNowA11yLabel: '{area}、スコアに入っていません',
      savedA11yLabel: '{area}、保存済みですが、現在スコアには入っていません',
      quitPlan: '禁煙プラン',
      quitPlanA11yLabel: '{area}。禁煙プラン',
      // Seima, 2 Dec 2026 (inventory 421). Japanese ordinals have only `other`; the selectordinal matches English
      quitPlanDay: '禁煙プラン・{day, selectordinal, other {#}}日目',
      quitPlanDayA11yLabel: '{area}。禁煙プラン、{day, selectordinal, other {#}}日目',
    },
    notBuilt: {
      title: 'この画面はまだできていません',
      body: 'のちのバージョンで追加されます。',
    },
  },
  // NEEDS NATIVE REVIEW: weekly review drafts by Sulaman from Halimat's section 16 and Dr. Fatima's F1, F4-F6 drafts.
  weeklyReview: {
    closeA11yLabel: 'ふりかえりを閉じる',
    progressA11yLabel: '{total}画面中{done}画面が完了',
    loadError: '週のふりかえりを開けませんでした。もう一度お試しください。',
    saveError: '最後の回答を保存できませんでした。もう一度お試しください。',
    step: {
      time: '約{minutes, plural, other {#分}}',
      questions: '今週の質問・{current}/{total}',
      monthly: '毎月の質問・{current}/{total}',
      quarterly: '3か月ごとの質問・{current}/{total}',
      last: '最後のステップ',
      short: '{current}/{total}',
    },
    week: {
      title: '今週のまとめ',
      firstWeek: 'はじめの1週間・ここがスタート地点です',
      wentWell: 'うまくいったこと',
      // RF-23, iPhone simulator at 200% (20 Dec): 「野菜を食べた日：7 / 日」. Japanese may break between any two characters,
      // so a no-break space does not help: a word joiner (U+2060) keeps each number with its counter (日, 晩, 歩).
      // Layout only, no wording change. The lines have no screen reader twin; U+2060 is not spoken.
      quiet: '静かな1週間でした。それで大丈夫です。',
      insightTeaser: 'Plusなら毎週ここにあなただけの気づきが表示されます',
      smokeFreeDays: '今週たばこを吸わなかった日：{count, plural, other {#\u2060日}}',
      // Seima, 2 Dec 2026 (quit-plan 12.5, G108; needs native review)
      vapeFreeDays: '今週電子たばこを吸わなかった日：{count, plural, other {#\u2060日}}',
      stepsDays: '7\u2060日中{count}\u2060日、{steps}\u2060歩以上',
      alcoholFreeDays: '今週お酒を飲まなかった日：{count, plural, other {#\u2060日}}',
      vegetableDays: '野菜を食べた日：{count, plural, other {#\u2060日}}',
      // RF-58: nights take 「晩」, as `pillar.sleep.duration.status` 「1晩平均」
      sleepNights: '7〜9時間眠れた夜：{count, plural, other {#\u2060晩}}',
      checkInDays: '今日のチェックをした日：{count, plural, other {#\u2060日}}',
    },
    typicalDay: {
      title: 'ふだんの1日',
      helper: '質問を合わせるためにうかがいます。スコアは変わりません。',
      sitting: '座っていることが多い',
      onFeet: '立ったり歩いたりすることが多い',
      physical: '体を使う仕事',
      shift: 'シフト勤務・夜勤',
      notWorking: '今は働いていない',
    },
    value: {
      days: '{count, plural, other {#日}}',
      hours: '{count, plural, other {#時間}}',
      cigarettes: '{count, plural, other {#本}}',
    },
    sameAsLastWeek: '先週と同じ・{value}',
    typeValueHint: '数字を入力',
    stepperLabel: {
      socialDays: 'しっかり話した日',
      strengthDays: '筋トレをした日',
      sittingHours: '1日に座っていた時間',
      tvHours: '1日にテレビや動画を見た時間',
      cigarettes: '1日のたばこの本数',
    },
    q: {
      conversationDays: '今週、大切な人としっかり話した日は何日ありましたか？',
      inPersonOrPhone: '主に会って話しましたか、それとも電話やビデオ通話でしたか？',
      inPerson: '会って',
      halfAndHalf: '半々くらい',
      byPhone: '電話やビデオ通話で',
      strengthDays: '今週、筋トレをした日は何日ありましたか？',
      strengthHelper: 'たとえばダンベル、ゴムバンド、腕立て伏せやスクワット、力のいる畑仕事（土を掘るなど）。',
      sittingHours: '今週のふだんの日、仕事中を除いて何時間座っていましたか？',
      sittingHoursAll: '今週のふだんの日、何時間座っていましたか？',
      sittingHelper: '家、車、乗り物の中で座っていた時間も含めます。',
      screenHours: 'テレビや動画は1日に何時間見ましたか？',
      cigarettes: '今週は1日に何本くらい吸いましたか？',
      quitOffer: '前回より本数が減っています。禁煙プランを使ってみますか？',
      quitOfferZero: '今週はたばこを吸いませんでした。吸わない毎日を続けるために禁煙プランを使ってみますか？',
      quitOfferOpen: '禁煙プランを見る',
      missedDays: '今週のほかの日も記録しますか？',
    },
    otherDays: {
      helper: '覚えている日だけで大丈夫です。空いている日があってもスコアは下がりません。',
      add: '追加',
      added: '追加済み',
      rowAddA11yLabel: '{date}、食事と飲み物を追加',
      rowAddedA11yLabel: '{date}、追加済み',
      foodQuestion: 'その日は何を食べましたか？',
      limitQuestion: 'その日、これらのどれかをとりましたか？',
      drinksTitle: 'その日のお酒',
    },
    // NOT LICENSED TEXT: the statements and instruction must be replaced with the WHO-5-J source text (Awata et al.)
    // before weeklyReview.who5Enabled.ja is turned on (Dr. Fatima F1, verify). The answer labels follow F1.
    who5: {
      instruction: '最近2週間のあなたの状態に最も近いものを、5つの項目それぞれについて選んでください。',
      timeFrame: '最近2週間',
      statement1: '明るく、楽しい気分で過ごした',
      statement2: '落ち着いた、リラックスした気分で過ごした',
      statement3: '意欲的で、活動的に過ごした',
      statement4: 'ぐっすりと休め、気持ちよくめざめた',
      statement5: '日常生活の中に、興味のあることがたくさんあった',
      answer5: 'いつも',
      answer4: 'ほとんどいつも',
      answer3: '半分以上の期間を',
      answer2: '半分以下の期間を',
      answer1: 'ほんのたまに',
      answer0: 'まったくない',
    },
    weight: {
      title: '体重',
      unitKg: 'kg',
      unitLb: 'ポンド',
    },
    waist: {
      title: '腹囲',
      unitCm: 'cm',
      unitIn: 'インチ',
    },
    quarterly: {
      intro: '3か月ごとにうかがう質問です。',
      purposeHelper: 'あなたにどのくらいあてはまりますか？',
      purpose1: '人生にはっきりとした目的がある',
      purpose2: 'ほとんどの日、自分にとって意味のあることをしている',
      purposeAnswer1: 'あまりあてはまらない',
      purposeAnswer2: '少しあてはまる',
      purposeAnswer3: 'だいたいあてはまる',
      purposeAnswer4: 'とてもあてはまる',
      // NEEDS NATIVE REVIEW. HW, F4 (RF-12). Avoids 「困ったとき」, the Need help label (G44), and 「危機」.
      closePeople: '何か問題があったとき、頼れる人は何人いますか？',
      closePeople0: '0人',
      closePeople1to2: '1〜2人',
      closePeople3to5: '3〜5人',
      closePeople6plus: '6人以上',
      groups: '定期的に集まるクラブ、チーム、ボランティア、教室、町内会やサークルなどに参加していますか？',
    },
    focus: {
      title: '来週の目標',
      ideasFor: '{area}のアイデア',
      keep: '今週の目標を続ける',
      // G04 (RF-58): area is 「項目」, never 「分野」
      otherArea: 'ほかの項目を選ぶ',
      save: '保存して終了',
      saveFocus: '保存',
      // Batch 8 rows 31-33
      changeTitle: '今週の目標を変更する',
      changeTitleNext: '来週の目標を変更する',
      changeHelper: '新しい目標は今日から始まります。すでに数えた日は、そのまま残ります。',
      changeHelperTomorrow: '新しい目標は明日から始まります。',
      savedToast: { sat: '1週間を保存しました。来週の土曜日にまた。', sun: '1週間を保存しました。来週の日曜日にまた。', mon: '1週間を保存しました。来週の月曜日にまた。' },
    },
    areaPicker: {
      // G04 (RF-58)
      title: '項目を選ぶ',
      helper: 'データのある項目だけが表示されます。ホームから追加できます。',
    },
    edit: {
      open: '回答を変更',
      hint: { sat: '土曜日まで変更できます。', sun: '日曜日まで変更できます。', mon: '月曜日まで変更できます。' },
    },
    thisWeek: '今週のふりかえり',
    continue: '続ける',
    moreBelow: '下にほかの回答があります',
    answerA11yLabel: '{label}、{count}件中{position}件目',
    catchUp: {
      tag: '週のふりかえりから・{date}までの週',
      conversationDays: '先週、大切な人としっかり話した日は何日ありましたか？',
      strengthDays: '先週、筋トレをした日は何日ありましたか？',
      sittingHours: '先週のふだんの日、仕事中を除いて何時間座っていましたか？',
      screenHours: 'テレビや動画は1日に何時間見ましたか？',
      cigarettes: '先週は1日に何本くらい吸いましたか？',
    },
  },
  // Our three alcohol questions (2f, alcohol-questions.md). Meaning approved by Dr. Fatima, 27 Dec 2026.
  // NEEDS NATIVE REVIEW. Change step2-alcohol-strings.md first.
  alcoholQuestions: {
    intro: 'この回答でスコアが変わることはありません。合わないかもしれない提案を表示しないために使います。どの質問もスキップできます。',
    chooseHigher: '2つの答えで迷ったときは、多いほうを選んでください。',
    days: { title: 'ふだんの1週間で、お酒を飲む日は何日ありますか？' },
    usual: { title: 'お酒を飲む日は、だいたいどのくらい飲みますか？' },
    most: { title: '過去4週間で、1日に飲んだお酒の量は、最大でどのくらいですか？' },
    answer: {
      lessThan1: '週に1日未満',
      none: '飲んでいない',
      upTo1: '1ドリンク以下',
      two: '2ドリンク',
      three: '3ドリンク',
      fourTo5: '4〜5ドリンク',
      sixPlus: '6ドリンク以上',
    },
  },
  // Seima's batch 8 rows 10-29 (applied 6 Dec 2026, RF-46). NEEDS NATIVE REVIEW; row 21 (`howSteps`) also needs Dr.
  // Fatima's JA check. One verb for "counted" (G113: 数える, as `pillar.changeFocus.body`), one for Undo (G114: 元に戻す,
  // as snap confirm).
  focusDetail: {
    doneToday: '今日やりました',
    doneYesterday: '昨日やりました',
    countedToday: '今日の分を数えました',
    countedTodaySteps: '歩数から今日の分を数えました',
    countedYesterday: '昨日の分を数えました',
    undo: '元に戻す',
    undoTodayA11y: '今日の分を元に戻す',
    undoYesterdayA11y: '昨日の分を元に戻す',
    announceCounted: '数えました。{progress}',
    announceUndone: '元に戻しました。{progress}',
    howTap: 'やった日は、「今日やりました」をタップしてください。',
    howSteps: '{steps}歩以上歩いた日は、自動で数えます。「今日やりました」をタップすることもできます。',
    howOnce: 'やったら、「今日やりました」をタップしてください。',
    until: '{date}まで',
    daysCounted: '数えた日：{days}',
    daySeparator: '、',
    headerA11y: '今週の目標、{area}。{action}。',
    saveError: '保存できませんでした。もう一度お試しください。',
    loadError: '今週の目標を読み込めませんでした。もう一度お試しください。',
    nextSavedToast: '来週の目標：{action}',
    // RF-14: HW checked by Dr. Fatima 14 Dec (#325); NEEDS NATIVE REVIEW (batch 12 row 1). Seima, 14 Dec 2026, from her
    // signed English (rulings 5.5, 12 Dec): "If you drink every day, talk to a doctor before stopping or cutting down
    // suddenly, even for a day." Back-translation: "If you are drinking alcohol every day, talk to a doctor before you
    // suddenly stop or cut down, even for just one day." G16 「お酒」; no 断酒 or treatment word; 「医師」 as G61. Then
    // native review.
    alcoholCaution: '毎日お酒を飲んでいる場合は、1日だけでも急にやめたり減らしたりする前に、医師に相談してください。',
  },
  // NEEDS NATIVE REVIEW: focus library drafts (Sulaman), batch 9 (RF-47). `activity.steps` and
  // `alcohol.oneMoreFreeDay` are Seima's batch 8 rows 35-36 (applied 6 Dec 2026; need Dr. Fatima's JA check).
  focusIdea: {
    activity: {
      walkAfterDinner: '夕食後に10分歩く',
      steps: '1日7,000歩以上歩く',
      walkAfterLunch: '昼食後に20分歩く',
      moveEveryHour: '1時間ごとに数分立って体を動かす',
    },
    food: {
      vegetablesTwice: '1日2食で野菜を食べる',
      fruitSnack: '甘いおやつの代わりに果物',
      waterNotSugary: '甘い飲み物の代わりに水やお茶',
    },
    fitness: {
      strengthTwice: '2日、筋トレをする',
      chairStands: '毎朝、いすから10回立ち上がる',
      gardening: '2日、力のいる畑仕事や土を掘る作業をする',
    },
    sleep: {
      sameBedtime: '毎晩だいたい同じ時間に寝る',
      screensOff: '寝る前30分は画面を見ない',
      morningLight: '朝10分、外に出る',
    },
    familyFriends: {
      callSomeone: '大切な人に電話する',
      meetSomeone: '友人や家族と会う',
      trySomething: 'クラブや教室、サークルに参加してみる',
    },
    alcohol: {
      oneMoreFreeDay: 'お酒を飲まない日をつくる',
      smallerGlass: '小さめのグラスを選ぶ',
      waterBetween: 'お酒の合間に水を1杯',
    },
    body: {
      halfPlateVegetables: 'お皿の半分を野菜にする',
      eatSlowly: '画面を見ずに、ゆっくり食べる',
      walkAfterMeal: 'いちばん大きな食事のあとに少し歩く',
    },
    mood: {
      quietMinutes: '毎日5分、自分のための静かな時間',
      outdoors: '毎日少し外で過ごす',
      goodThing: '毎晩、よかったことを1つ書く',
    },
    purpose: {
      enjoyTime: '好きなことをする時間をつくる',
      helpSomeone: '誰かに親切なことをする',
      lookForward: '楽しみな予定を1つ立てる',
    },
    healthNumbers: {
      bloodPressure: '今週1回、血圧をはかる',
      bookCheck: '医師や看護師のチェックを予約する',
      writeDown: '最近の検査結果を書きとめる',
    },
    smokeFree: {
      cravingPlan: '吸いたくなったときにすることを決めておく',
      // Seima's draft, 1 Dec 2026 (F8; needs native review). 「家族」 avoided: housemates may not be family
      smokeFreeHome: '一緒に暮らす人と、たばこは家の外で吸うよう話し合う',
    },
  },
  // Areas to add (docs/localisation/step1-strings.md).
  // NEEDS NATIVE REVIEW (batch 27, step 1).
  areasToAdd: {
    title: '追加できる項目',
    line: {
      healthNumbers: '血圧、血糖値、コレステロールのうち、最近の数値があれば追加できます。',
      healthNumbersNoSugar: '血圧かコレステロールの、最近の数値があれば追加できます。',
    },
    fillingIn: '少しずつ準備が進む項目',
    empty: '今のところ、追加するものはありません。',
    needValue: '先に日数を選んでください。',
  },
  // One height, weight or waist, wherever it is typed (Dr. Fatima's step 1 rulings, 3.1).
  // NEEDS NATIVE REVIEW (batch 27, step 1).
  valueCheck: {
    title: 'これで合っていますか？',
    body: '入力した値は{value}です。',
    bodyHidden: '体重の数値を表示しない設定のため、数値は表示していません。はっきりしない場合は、もう一度入力してください。',
    confirm: 'はい、保存する',
    change: '変更する',
    weightRefused: '{unit}で表した体重ではないようです。数値と単位を確認してください。',
    heightRefused: '{unit}で表した身長ではないようです。数値と単位を確認してください。',
    waistRefused: '{unit}で表した腹囲ではないようです。数値と単位を確認してください。',
    yearRefused: '生まれた年を確認してください。',
  },
  // NEEDS NATIVE REVIEW (batch 27, step 1).
  ageCheck: {
    title: '18歳以上ですか？',
    adultsOnly: '{app}は、18歳以上の方のためのアプリです。',
  },
  // NEEDS NATIVE REVIEW (batch 27, step 1).
  profile: {
    needValue: '先に数値を入力してください。',
    title: 'プロフィール',
    rowEmptyA11y: '{label}、まだ追加していません',
    // The card of details found in the health app (docs/design/profile.md 10; batch 41).
    fromHealth: {
      title: 'プロフィールに保存しますか？',
      optional: '答えなくてもかまいません。',
      replaces: '現在のプロフィール：{value}。保存すると、新しい内容に置き換わります。',
      dontSave: '保存しない',
      notSaved: '保存しませんでした',
      buttonA11y: '{action}：{item}、{value}',
      wheelchairNo: 'これをプロフィールに保存するまで、活動量はスコアに入りません。',
    },
    wheelchair: {
      row: '車いす',
    },
    // Weights and waists (step 1, 1e-2). Seima, 26 Dec 2026, step1-strings.md rows 52 to 68 and 90. NEEDS NATIVE REVIEW (batch 27).
    hideWeightHelper: '体重と腹囲は、これまでどおりスコアに使われます。数値が表示されないだけです。',
    weights: {
      add: '体重を追加',
      fromSetup: 'はじめの設定で入力',
      deleteA11y: '{date}の{value}を削除',
      deleteHiddenA11y: '{date}の体重を削除',
      deleteSetupA11y: 'はじめの設定で入力した{value}を削除',
      deleteSetupHiddenA11y: 'はじめの設定で入力した体重を削除',
      deleteTitle: 'この体重を削除しますか？',
      deleteBody: 'この数値を除いて、スコアを計算しなおします。',
      // Step 2 (2i), signed: never the health app's name (rulings of 27 Dec 2026, section 5).
      fromHealthApp: 'この体重は、別の健康管理アプリから取り込んだものです。そちらで削除しても、ここには残ることがあります。ここでも削除できます。',
      deleteBodyHealthApp:
        'この体重1件だけが、お使いのすべてのスマートフォンで、このアプリから削除されます。取り込み元の健康管理アプリからは削除されません。この日の体重がもう一度取り込まれることはありませんが、自分で入力できます。削除した体重を除いて、スコアを計算しなおします。',
      keep: '残しておく',
      delete: '削除する',
      deleted: '体重を削除しました。',
      deleteError: '削除できませんでした。もう一度お試しください。',
    },
    waists: {
      add: '腹囲を追加',
      deleteHiddenA11y: '{date}の腹囲を削除',
      deleteTitle: 'この腹囲を削除しますか？',
      deleted: '腹囲を削除しました。',
    },
    tobacco: {
      row: 'たばこ・ニコチン',
      planRunning: '禁煙プランは続いています。ここで変更しても、プランは止まりません。',
      quitting: 'やめるものは何ですか？',
      newDate: '禁煙開始日のあとに新しく使いはじめたものがある場合は、禁煙プランで新しい日付を選べます。',
      needAnswer: '先に、それぞれの質問の答えを選んでください。',
    },
  },
  // String inventory 7a (Seima's drafts, not native-approved).
  pillar: {
    detail: {
      nextStepTitle: '次の一歩',
      notAddedYet: 'まだ追加していません',
      addNow: '今すぐ追加',
      addHelper: '追加していない項目があっても、スコアは下がりません。',
      levelBuilding: '準備中・{progress}',
      progress:
        '{unit, select, days {{need}日中{have}日} nights {{need}日中{have}日} taps {{need}回中{have}回} weeks {{need}週中{have}週} other {{need}中{have}}}',
      buildingLine:
        '今のところ{progress}です。{unit, select, days {{need}日} nights {{need}日} taps {{need}回} weeks {{need}週} other {{need}}}になると、{area}がスコアに加わります。',
      buildingDoneToday: '今日やることは、もうありません。',
      buildingAuto: 'スマートフォンやスマートウォッチから、自動で記録されます。',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      buildingWeekly: '週のふりかえりで、毎週おたずねします。',
      gapExpired: '最後に追加したのは{monthYear}です。新しく追加できます。',
      // NEEDS NATIVE REVIEW (batch 37).
      changeAnswer: '回答を変更',
      changeAnswerA11y: '回答を変更：{part}',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      savedNotMeasured: '保存済みですが、現在スコアには入っていません',
      // NEEDS NATIVE REVIEW (batch 37). Flags HW, LEN.
      notMeasured: 'スコアに入っていません',
      seeFocus: '今週の目標を見る',
      // NEEDS NATIVE REVIEW (batch 33).
      allPoints: "現在スコアに入っている要素では、{points}点すべてを取れています。",
      nothingToChange: '今のところ、ここで変えることはありません。',
      scoreOffTitle: 'スコアはオフです',
      scoreOffBody: 'オンにすると、この項目のレベル、点数、次の一歩が表示されます。',
      scoreOffTurnOn: 'オンにする',
      // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "The score is paused"
      scorePausedTitle: 'スコアは一時停止しています',
      // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "When the score resumes,
      // the level, points and next step for this area are shown."
      scorePausedBody: 'スコアが再開すると、この項目のレベル、点数、次の一歩が表示されます。',
      // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "See the reason"
      scorePausedSeeWhy: '理由を見る',
      whatCounts: 'スコアに入るもの',
      addPart: '追加',
      addPartA11y: '{part}を追加',
      gapWeeklyReview: '週のふりかえりでおたずねします',
      // NEEDS NATIVE REVIEW (batch 36).
      gapCheckIn: '今日のチェックでおたずねします',
      gapDevice: 'スマートフォンやスマートウォッチから記録されます',
      gapHelper: '追加していない要素があっても、この項目の点数は下がりません。',
      yourData: 'これまでの記録',
      todaySoFar: '今日（ここまで）',
      nothingA11y: '記録なし',
      dataRowA11y: '{date}、{value}。',
      pointsTitle: '点数',
      points: '{max}点中{points}点',
      // NEEDS NATIVE REVIEW (batch 33).
      pointsCounted: "現在スコアに入っている要素だけで計算しています。入っていない要素があっても、この項目の点数は下がりません。",
      partPoints: '{part}：{max}点中{points}点',
      weight: '{area}は、スコア100点のうち最大{weight}点です。',
      notCounted: 'まだスコアに入っていません。追加していない項目があっても、スコアは下がりません。',
      source: 'データ元：{sources}',
      whyMatters: 'なぜ大切なのか',
      headerA11y: '{area}。{level}。',
      makeFocusA11y: '今週の目標にする：{action}',
      focusSavedToast: '今週の目標：{action}',
      loadingA11y: '{area}を読み込んでいます',
      error: 'この項目を読み込めませんでした。もう一度お試しください。',
    },
    source: {
      appleHealth: 'ヘルスケア',
      healthConnect: 'ヘルスコネクト',
      checkIns: '今日のチェック',
      weeklyReview: '週のふりかえり',
      answers: 'ご自身の回答',
      readings: '追加した数値',
    },
    changeFocus: {
      title: '今週の目標を変更しますか？',
      body: '新しい目標は今日から始まります。「{currentAction}」ですでに数えた日は、そのまま残ります。',
      confirm: '目標を変更する',
      keep: '今の目標のままにする',
    },
    why: {
      title: '{area}が大切な理由',
      sourcesTitle: '出典',
    },
    activity: {
      add: '歩数はスマートフォンやスマートウォッチから記録されます。まだ届いていません。',
      data: '歩数（直近7日）',
      why: '歩くことも含め、日中によく体を動かすことは、健康で長生きすることと関連しています。差が最も大きいのは最初の数千歩で、その後はゆるやかになるため、極端にたくさん歩く必要はありません。',
      steps: { name: '歩数', status: '1日平均{steps}歩' },
      activeMinutes: {
        name: '活発に動いた時間',
        help: '早歩き以上の運動です。きつめの運動は2倍で数えます。',
        status: '直近7日で{minutes, plural, other {#分}}',
      },
      sitting: { name: '仕事以外で座っている時間', status: '1日約{hours}時間' },
      tv: { name: 'テレビ・動画', status: '1日約{hours}時間' },
      // NEEDS NATIVE REVIEW (batch 37). Flags HW, LEN, GL. "Yet" (まだ) stays, never "soon" (Dr. Fatima, 31 Dec 2026).
      whyGeneral: '日中によく体を動かすことは、健康で長生きすることと関連しています。',
      addQuestion: '車いすの使用について、1つの質問に答えてください。',
      wheelchair: {
        notMeasured: 'このアプリではまだ、車いすを使う方の活動量を測ることができません。0点として計算することはありません。ほかの項目のうち、どれか6\u2060項目があれば、スコアが表示されます。',
        line: 'この質問への回答があるまで、活動量はスコアに入りません。回答をもとに、アプリで活動量を測れるかどうかがわかります。',
        change: '回答を変更',
        changeA11y: '回答を変更：車いすを使っていますか？',
      },
    },
    food: {
      add: '今日のチェックで、食事の質問に答えてください。',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      buildingLater: '食事の質問は、{time}にまた表示されます。',
      // NEEDS NATIVE REVIEW (batch 36). Flags HW, LEN.
      stillCounts: '直近の食事の回答は、{date}\u2060まで（当日を含む）、引き続きスコアに使われます。1\u2060週間のうち3\u2060日分の回答がそろうと、食事の項目が更新されます。',
      data: '食事（直近7日）',
      dataRow: '{good, plural, other {良い食品グループ#つ}}・{limit, plural, other {控えたいもの#つ}}',
      why: '野菜、果物、全粒穀物、豆、ナッツ、魚を多めに、加工食品や塩分の多い食べ物を少なめにすることは、健康で長生きすることと関連しています。数えるのは食品グループで、カロリーや量ではありません。',
      goodGroups: {
        name: '良い食品グループ',
        help: '野菜、果物、玄米・雑穀など、豆・大豆製品、ナッツ・ごまなど、魚介類、オリーブ油・なたね油・ごま油',
        status: '1日平均{avg}グループ（記録{days, plural, other {#日}}）',
      },
      limitFoods: {
        name: '控えたいもの',
        help: 'ハム・ソーセージ、甘い飲み物、揚げ物やファストフード、甘いお菓子や菓子パン、塩分の多いもの',
        status: '1日平均{avg}種類（記録{days, plural, other {#日}}）',
      },
    },
    alcohol: {
      add: '今日のチェックで、お酒の質問に答えてください。',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      buildingLater: 'お酒の質問は、{time}にまた表示されます。',
      addQuestion: 'お酒について、1つの質問に答えてください。',
      updatesItself: 'お酒の記録がある最後の「今日のチェック」から7日後に、この項目は自動で更新されます。',
      data: 'お酒（直近7日）',
      dataRow: '{count, plural, other {#ドリンク}}',
      why: 'お酒を減らすことは、健康で長生きすることと関連しています。飲まない場合は、すべての点数が入ります。',
      pattern: {
        name: '直近7日のお酒',
        status: '{drinks, plural, other {#ドリンク}}（回答{days, plural, other {#日}}）',
        nonDrinker: 'お酒は飲まないとお答えいただいています',
      },
    },
    sleep: {
      add: '今日のチェックで、昨夜の睡眠を確認してください。',
      data: '睡眠（直近7日）',
      why: '規則正しい時間に7〜8時間ほど眠ることは、健康で長生きすることと関連しています。',
      duration: { name: '睡眠時間', status: '直近7日で1晩平均{duration}' },
      regularity: {
        name: '規則正しい睡眠時間帯',
        help: 'だいたい同じ時刻に寝て、起きること',
        status: '寝る時刻・起きる時刻のずれは、ふだん{minutes}分ほどです',
        gap: '朝のチェックで睡眠を確認すると、数えられます',
      },
      rested: {
        name: '疲れのとれ具合',
        help: '睡眠カードの、任意で選べる顔マーク',
        status: '直近7日で{count, plural, other {#回}}回答',
        gap: '任意です。睡眠カードで、疲れのとれ具合をタップしてください。',
      },
    },
    mood: {
      add: '今日のチェックで、今の気分をタップしてください。',
      why: '多くの日を気分よく過ごし、自分をいたわる方法を持っていることは、健康で長生きすることと関連しています。アプリが気分を判定することはありません。',
      trend: { name: '気分の記録', status: '直近30日で{count, plural, other {#回}}' },
      who5: { name: '気分についての5つの質問', help: '月に1回、週のふりかえりで答える5つの短い文' },
      practice: {
        name: '心を整える時間',
        help: '心を落ち着ける時間、ヨガ、屋外で過ごす時間など、ご自身で選んだもの',
        status: '直近4週間で週平均{days}日',
      },
    },
    fitness: {
      add: '今週、筋トレをした日数を教えてください。',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      countsFromReview: '回答は、週のふりかえりの日から反映されます。2週分の回答がそろうと、この項目がスコアに加わります。',
      why: '体力があり、定期的に筋トレをすることは、何歳であっても、健康で長生きすることと関連しています。',
      cardio: {
        name: '全身持久力',
        help: '一部のスマートウォッチで測定できます（VO2 max）',
        gap: '測定できるスマートウォッチが必要です。お持ちでなくても、スコアは下がりません。',
      },
      strength: { name: '筋トレをした日', status: '直近4週間で週平均{avg}日' },
    },
    familyFriends: {
      add: '頼れる人について、1つの質問に答えてください。',
      why: '大切な人と定期的に関わることは、健康で長生きすることと関連しています。',
      socialDays: { name: 'しっかり話した日', status: '直近4週間で週平均{avg}日' },
      closePeople: { name: '頼れる人', status: '回答：{band}' },
      groups: { name: '定期的に集まるグループ', status: '回答：{answer}' },
    },
    body: {
      add: '体重を追加してください。数秒で終わります。',
      addWithHeight: '身長と体重を追加してください。',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      addHeight: '身長を追加してください。',
      why: '身長に対する腹囲と体重は、長い目で見た健康と関連しています。65歳からは、範囲が広くなります。',
      pointsHidden: '体重の数値を表示しない設定のため、点数は表示していません。',
      // `status` and `statusWith`: NEEDS NATIVE REVIEW (batch 40).
      bmi: { name: '体重と身長', status: '{value}・{date}に追加', statusWith: '{value}・{detail}', statusHidden: '{date}に追加' },
      waistToHeight: { name: '腹囲', help: 'おへその高さで、お腹まわりを測ります' },
    },
    purpose: {
      add: '短い質問2つに答えてください。30秒ほどです。',
      why: '生きがいを感じていることは、健康で長生きすることと関連しています。研究はまだ初期段階のため、この項目は3点です。',
      purpose: { name: '生きがいの質問', help: '3か月ごとに、短い文2つ' },
    },
    smokeFree: {
      add: 'たばこについての質問1つに答えてください。10秒ほどです。',
      startQuit: '禁煙プランを始める',
      quitBody: '準備ができたら、禁煙プランが1日ずつ支えます。',
      // Seima, 2 Dec 2026: was 「禁煙プランは電子たばこにも使えます」, which can be misread as "you can use e-cigarettes in
      // the quit plan" (the switching message ruling 4 forbids). Now "you can use the quit plan to stop e-cigarettes too".
      vapeQuit: '準備ができたら、電子たばこをやめるときにも禁煙プランを使えます。',
      // Meaning checked by Dr. Fatima 1 Jan 2027. NEEDS NATIVE REVIEW (batch 36). Flags HW, LEN.
      risesEachYear: 'やめてから1年、5年、15年の節目に、点数が上がります。これについては、1年に1回ほど、アプリの中でもう一度おたずねします。',
      // Seima, 1 Dec 2026 (inventory 523; decision 54, F10; needs native review): 「翌日から」 = from the next day
      pointsFromQuit: '点数は禁煙開始日の翌日から入りはじめ、その後、年がたつにつれて上がっていきます。',
      // Seima, 2 Dec 2026 (inventory 523a, 523b redone for the {time} change; HW signed EN; needs native review).
      // Area name G11 in 「」. No 「明日から」: the plan's own day and the time, 「2日目の{time}から」 (4:00).
      quitDayOne: '禁煙プラン1日目です。「たばこなし」の点数は、2日目の{time}から入りはじめます。',
      pointsStartTomorrow: '点数は、禁煙プラン2日目の{time}から入りはじめます。',
      // Seima, 2 Dec 2026 (quit-plan 12.1, inventory 520-522, 633-637; needs native review)
      openQuit: '禁煙プランを開く',
      quitDate: '禁煙開始日は{date}です。',
      quitDay: '禁煙プラン{day, selectordinal, other {#}}日目です。',
      pointsPaused: '点数は今、一時的に止まっています。たばこを吸わない日が何日かあると、自然に戻ります。',
      pointsPausedVape:
        '「たばこなし」の点数は今、はじめの点数に戻っています。電子たばこを吸わない日が何日かあると、自然にまた上がります。',
      quitDayOneVape: '禁煙プラン1日目です。「たばこなし」の点数は、2日目の{time}から上がります。',
      pointsFromQuitVape: '「たばこなし」の点数は、禁煙開始日までは今のままです。翌日から上がります。',
      pointsUpTomorrowVape: '「たばこなし」の点数は、禁煙プラン2日目の{time}から上がります。',
      // RF-84: HW checked by Dr. Fatima 14 Dec (#331); NEEDS NATIVE REVIEW. Batch 13 row R1, word for word. Back-translation:
      // "Not smoking is one of the habits most strongly linked to living a long, healthy life. E-cigarettes are also
      // included here. At the milestones of 1, 5 and 15 years after quitting, the points go up." 電子たばこ, not
      // 加熱式たばこ: heated tobacco counts as smoking (scoring 6.3), so 「たばこ」 covers it (Dr. Fatima, 14 Dec).
      why: 'たばこを吸わないことは、健康で長生きすることと最も強く関連している習慣のひとつです。電子たばこも、ここに含まれます。やめてから1年、5年、15年の節目に、点数が上がります。',
      tobaccoStatus: {
        name: 'たばこ・ニコチン',
        status: {
          never: 'たばこ・ニコチンは使ったことがない',
          quit: '{years, plural, other {#年}}前にやめた',
          quitUnderYear: 'やめてから1年未満',
          vape: '電子たばこのみ（たばこは吸わない）',
          current: '現在吸っている',
        },
      },
      // Inventory 531-532 with the "Your answer:" prefix of row 479 (F8). Confirmed by Seima, 1 Dec 2026; needs native review
      home: {
        noOne: '回答：家の中でたばこを吸う人はいません',
        someone: '回答：家の中でたばこを吸う人がいます',
      },
    },
    healthNumbers: {
      why: '血圧・血糖値・コレステロールを知っておくと、ご自身と医師が健康を見守るのに役立ちます。アプリが数値を判断することはありません。医師から言われた範囲内かどうかは、ご自身で入力します。',
      // NEEDS NATIVE REVIEW: `nameInSentence` is new for F7 (`healthNumbers.check.blocked`); the name in sentence form.
      bloodPressure: { name: '血圧', nameInSentence: '血圧' },
      bloodSugar: { name: '血糖値', nameInSentence: '血糖値' },
      cholesterol: { name: 'コレステロール', nameInSentence: 'コレステロール' },
      measured: '{date}に測定',
      targetLine: '医師から言われた範囲内：{answer}',
      // String inventory 268, Seima's draft (NEEDS NATIVE REVIEW; G60, no 「目標」).
      targetRange: '医師から言われた範囲内ですか？',
      askDoctor: 'どの範囲が目安になるか、医師に相談してみてください。',
      addReading: '数値を追加',
      addReadingA11y: '数値を追加：{number}',
      addFirst: '血圧の数値を追加してください。薬局やドラッグストアで測れば、2分ほどです。',
      // NEEDS NATIVE REVIEW (batch 27, step 1).
      savedNotCounted: '数値は保存されています。現在、スコアには使われていません。',
      // The link under the readings (2c). NEEDS NATIVE REVIEW (batch 29).
      seeAll: 'すべての数値を見る',
      // NEEDS NATIVE REVIEW (batch 33).
      addFromTest: "最近の検査の{number}を追加してください。",
    },
  },
  scoreInfo: {
    title: 'スコアのしくみ',
    measuredCount: '11項目中{count}項目を記録済み。',
    measuredBuilding: '11項目中{count}項目を記録済み。あと{missing}項目を追加すると、スコアが表示されます。',
    whatItIsTitle: 'スコアとは',
    intro: 'スコアは、健康で長生きすることと関連する11の習慣の項目を合わせたものです。各項目の点数は、公表された研究に基づいています。',
    whatItIsntTitle: 'スコアが示さないこと',
    whatItIsnt:
      '生活習慣のスコアで、医療検査ではありません。何かを診断するものではなく、寿命を予測するものでもありません。健康について気になることがあれば、医師に相談してみてください。',
    addsUpTitle: '点数の内訳',
    addsUpLine: '各項目の点数（合計100点）：',
    groupPoints: '{group}・{points}点',
    extras: '水分補給や日焼け止めなどの「ちょっといい習慣」でもらえるのは、バッジだけです。点数が増えたり減ったりすることはありません。',
    missingTitle: '追加していない項目',
    measured: '追加していない項目があっても、スコアは下がりません。スコアは、追加した項目だけで計算しています。',
    minimum: 'スコアの数値は、6項目以上を追加すると表示されます。',
    levelsTitle: 'レベル',
    levelsLine: 'ホームでは、各項目を点数ではなく、ことばで表示します：',
    level: {
      gettingStarted: 'これから・この項目の点数の45%未満',
      good: '順調・45〜79%',
      great: 'とても順調・80%以上',
      notAdded: '—・まだ追加していません',
    },
    evidenceTitle: '研究の裏付けの強さ',
    evidenceIntro: '各項目に、健康で長生きすることとの関連を示す研究がどれくらいあるかを表示しています。あなたではなく、研究についての説明です。',
    evidence: {
      label: '研究の裏付け：{level}',
      strong: '強い',
      moderate: '中程度',
      early: '初期段階',
    },
    evidenceMeaning: {
      strong: '長年にわたる多くの大規模研究が、同じ方向を示しています。',
      moderate: '大規模研究が同じ方向を示していますが、まだわかっていない点もあります。',
      early: '研究がまだ少ないため、この項目の点数も少なめです。',
    },
    updatesTitle: 'スコアが変わるとき',
    updates:
      'スコアは、アプリを開いたときと何かを追加したあとに、スマートフォンの中で計算されます。はじめの1週間で、ふだんの様子をつかみます。その後は、前回の週のふりかえりの日と比べます。',
    whatChanged: '今週変わったこと',
    methodLink: '計算方法と出典（詳しく）',
    version: '計算方法のバージョン{version}',
    footer: '生活習慣のスコアです。医療検査ではありません。',
    areaRow: '最大{weight}点・研究の裏付け：{level}',
    areaRowA11y: '{area}。最大{weight}点。研究の裏付け：{level}。',
    fitnessComingSoon: '体力テスト（2点）：近日対応予定',
    // Seima, 1 Dec 2026 (inventory 585; decision 54, F10; needs native review and Dr. Fatima's back-translation check):
    // 「当日まで」 includes the quit date; 「翌日から」 starts the points the next day. Sentence 3, Seima, 2 Dec 2026.
    smokeFreeQuit:
      'たばこを吸う人の場合、この項目は禁煙開始日の当日まで0点です。翌日から点数の一部が入り、1年、5年、15年たつと、さらに増えます。直近7日のうち3日以上たばこを吸ったと記録された場合は、その状況が変わるまで、また0点になります。',
    // What changed this week (pillar-detail 14.4): an area counted at the last weekly score and not counted now. Never
    // "dropped", "lost" or "expired".
    change: {
      // NEEDS NATIVE REVIEW: Seima's draft (19 Dec 2026, #424) of the English Dr. Fatima signed 19 Dec (string inventory row 575).
      // Health wording checked by Dr. Fatima 19 Dec 2026 (back-translation, #424).
      paused: '{area}は、今はスコアに入っていません。この項目の最近のデータがあれば、またスコアに入ります。',
      // The first sentence of the line above (Dr. Fatima, 27 Dec 2026). NEEDS NATIVE REVIEW with it.
      pausedHealthNumbers: '{area}は、今はスコアに入っていません。',
      // NEEDS NATIVE REVIEW (batch 37). Flags HW, GL. The first sentence is the line above.
      pausedActivityQuestion: '活動量は、今はスコアに入っていません。これについて、質問が1つあります。',
      answerQuestion: '質問に答える',
    },
  },
  // Seima, 2 Dec 2026 (quit-plan.md 12.2-12.4; inventory 638-659; needs native review). 「禁煙プラン」 (G53) and
  // 「禁煙開始日」 are the plan's names for everyone, vapers included; vaper branches say 電子たばこ and never pair it
  // with 禁煙 as a means ("電子たばこで禁煙"). 電子たばこ only, never 加熱式たばこ. No 療法 / 治療, no brands.
  quitPlan: {
    title: '禁煙プラン',
    startsOn: '{date}に始まります',
    dayHero: '{day, selectordinal, other {#}}日目',
    quitDateLine: '禁煙開始日：{date}',
    // RF-23 (20 Dec): word joiner (U+2060) between the number and 日, as the weekly review's `week.*Days` lines.
    freeDays:
      '{product, select, vape {これまでに電子たばこを吸わなかった日：{count, plural, other {#\u2060日}}} other {これまでにたばこを吸わなかった日：{count, plural, other {#\u2060日}}}}',
    freeDaysHelper: '今日のチェックの回答から数えています。',
    howTitle: 'プランのしくみ',
    how: {
      checkIn:
        '{product, select, vape {禁煙開始日からは、今日のチェックで「今日は電子たばこを吸わずに過ごせましたか？」とおたずねします。} other {禁煙開始日からは、今日のチェックで「今日はたばこを吸わずに過ごせましたか？」とおたずねします。}}',
      everyDay: '今日のチェックで毎日おたずねします。答えるのは数秒で終わります。',
      slips:
        '{product, select, vape {吸った日があれば、「少し吸いました」をタップしてください。プランはそのまま続きます。電子たばこを吸わなかった日は、どの日もちゃんと数に入ります。} other {吸った日があれば、「少し吸いました」をタップしてください。プランはそのまま続きます。たばこを吸わなかった日は、どの日もちゃんと数に入ります。}}',
    },
    // "nicotine replacement" as 「ニコチンパッチやガム」 (product types, no brand), not ニコチン置換療法 (Dr. Fatima, Q5)
    support: 'やめるためのサポートは、ニコチンパッチやガムのことも含めて、薬剤師や医師に相談してみてください。',
    changeDate: '禁煙開始日を変更する',
    stopLink: '禁煙プランを終了する',
    setup: {
      title: '{product, select, vape {電子たばこをやめる日を、いつにしますか？} other {たばこをやめる日を、いつにしますか？}}',
      helper: 'ご自身に合う日を選んでください。あとから変更できます。',
      today: '今日',
      tomorrow: '明日',
      anotherDay: '別の日',
      anotherDayHelper: '今日から2週間先まで',
      datesA11y: '下に{count, plural, other {#日分}}の日付があります',
      chooseFirst: '先に日にちを選んでください。',
      confirm: '禁煙開始日を決める',
      savedToast: '禁煙プランを設定しました。',
      saveError: '禁煙開始日を保存できませんでした。もう一度お試しください。',
    },
    change: {
      title: '禁煙開始日の変更',
      current: '現在の禁煙開始日：{date}',
      restartNote:
        '{product, select, vape {日数は新しい日付から数えなおします。これまでに電子たばこを吸わなかった日は、今日のチェックの記録に残ります。} other {日数は新しい日付から数えなおします。これまでにたばこを吸わなかった日は、今日のチェックの記録に残ります。}}',
      pointsRestart:
        '{product, select, vape {「たばこなし」の点数は、いったんはじめの点数に戻り、新しい禁煙開始日の翌日から、また上がります。} other {「たばこなし」の点数は、新しい禁煙開始日の翌日から、また入りはじめます。}}',
      confirm: '新しい日付を保存する',
      savedToast: '禁煙開始日を変更しました。',
    },
    stop: {
      title: '禁煙プランを終了しますか？',
      body: '{product, select, vape {禁煙開始日は削除され、毎日の電子たばこについての質問も終わります。新しいプランはいつでも始められます。} other {禁煙開始日は削除され、毎日のたばこについての質問も終わります。新しいプランはいつでも始められます。}}',
      confirm: 'プランを終了する',
      keep: 'プランを続ける',
      question: '{product, select, vape {今、電子たばこもたばこも吸わずに過ごせていますか？} other {今、たばこを吸わずに過ごせていますか？}}',
      yes: 'はい、禁煙開始日はそのままにする',
      yesHelper: '毎日の質問は終わります。禁煙開始日は{date}のままです。',
      no: 'いいえ、今はまだ',
      noHelper: '禁煙開始日は削除されます。新しいプランはいつでも始められます。',
      toast: '禁煙プランを終了しました。',
      keptToast: '禁煙開始日はそのままです。',
    },
  },
  // Progress (home-and-pillars, Progress tab; string inventory 270-275). `moved.newArea` is also a line of How your
  // score works, What changed this week (pillar-detail 14.4), and of the weekly review's step 1.
  progress: {
    history: {
      // NEEDS NATIVE REVIEW: Seima's drafts, 2 Jan 2027. Meaning checked by Dr. Fatima the same day (back-translation).
      title: 'これまでのスコア',
      range: '直近8週間・100点満点',
      notYet: '2週分のスコアがそろうと、ここに表示されます。',
      a11y: 'これまでのスコア、100点満点。最初は{firstDate}、{first}点。最新は{lastDate}、{last}点。すべての週は、下の一覧にあります。',
    },
    past: {
      // Needs native review (batch 26).
      title: "これまでの週",
      noScore: "この週のスコアはありません",
      loadError: "これまでの週を読み込めませんでした。",
    },
    week: {
      // NEEDS NATIVE REVIEW: Seima's drafts, 2 Jan 2027. Meaning checked by Dr. Fatima the same day (back-translation).
      noScoreWhy: '週のスコアを出すには、週のふりかえりの日にアプリを開くことと、6項目以上が記録済みであることが必要です。',
      focus: '目標・{area}',
      notMeasured: '「—」は、スコアに入っていない項目です。0点として計算することはありません。',
      notMeasuredA11y: 'スコアに入っていない項目を、0点として計算することはありません。',
    },
    moved: {
      // NEEDS NATIVE REVIEW: Seima's drafts (20 Dec 2026, #425) of the English Dr. Fatima signed on #425 (string inventory
      // rows 271, 272, 272a-272i; why-score-moved 8 and 10). スコア (G02), score points 点, 「アップ」/「ダウン」 as Home's
      // `home.score.trend*` (G08), areas 項目 (G04), 「ふりかえり」 (G40). `then` puts `{date}` first, so the date's own
      // （日） never sits inside another bracket.
      // Halimat's 200% simulator review (20 Dec 2026): 「12月14日（月）のふりか / えり：93」. Word joiners (U+2060, as
      // EN/AZ's no-break space before `{score}`) keep 「ふりかえり」 whole and 「：」 with the score, and join `{date}` to
      // 「の」, so `then` breaks only after 「の」. Layout only, no wording change: Dr. Fatima's sign-off holds.
      title: 'スコアが変わった理由',
      now: '今のスコア：\u2060{score}',
      then: '{date}\u2060のふ\u2060り\u2060か\u2060え\u2060り\u2060：\u2060{score}',
      summaryA11y: '今のスコアは{now}です。{date}のふりかえりでは{then}でした。{trend}',
      biggestTitle: '変わった項目',
      higher: '{area}・{count}点アップ',
      lower: '{area}・{count}点ダウン',
      higherA11y: '{area}、{count, plural, other {#点}}アップ。',
      lowerA11y: '{area}、{count, plural, other {#点}}ダウン。',
      pointsNote: '100点満点のスコアの点数で、ふりかえりの日と比べた変化です。',
      // NEEDS NATIVE REVIEW. Health wording checked by Dr. Fatima 20 Dec 2026 (back-translation, #425).
      // Back-translation: "No area changed by 1 point or more. It is the result of small changes adding up."
      small: '1点以上変わった項目はありません。小さな変化が積み重なった結果です。',
      notYet: 'はじめての週のふりかえりのあと、スコアが変わった理由をここで確認できます。',
      noNumber: 'スコアが数字で表示されるようになると、変わった理由をここで確認できます。',
      // NEEDS NATIVE REVIEW: Seima's draft (19 Dec 2026, #424) of the English Dr. Fatima signed 19 Dec (string inventory row 273).
      // Health wording checked by Dr. Fatima 19 Dec 2026 (back-translation, #424).
      newArea: '{area}がスコアに入るようになりました。',
    },
  },
  help: {
    link: '困ったときは',
    title: 'ひとりで抱え込まなくて大丈夫です',
    // new (need-help.md 4.3, 7.1): the automatic sheet only. EN approved by Dr. Fatima 29 Nov; this text is the 7.1 draft, for Seima and the native reviewers
    auto: {
      line: 'いま、とても苦しいと感じているなら、話を聞いてくれる人がいます。記録はそのまま残っているので、いつでも戻れます。',
      back: '記録に戻る',
      // RF-07 (Seima, 6 Dec 2026): EN signed by Dr. Fatima (review-sprint-rulings 1). Batch 8 rows 6-7: word for word
      // `line` and `back` above with 「記録」 → 「回答」 (need-help 4.3.1; A3 asks the reviewer about 「回答」). NEEDS Dr.
      // Fatima's HW check and native review.
      lineAnswer: 'いま、とても苦しいと感じているなら、話を聞いてくれる人がいます。回答はそのまま残っているので、いつでも戻れます。',
      backAnswer: '回答に戻る',
    },
    emergency: {
      text: '身の危険が迫っているときは、{number}に電話してください。',
      button: '{number}に電話する',
      police: '{number}（警察）に電話する',
      // RF-55 follow-up (Seima, 18 Dec): EN signed by Dr. Fatima 18 Dec. Full-width colon; screen readers read
      // 「警察：1 1 0番」, never 「百十番」. NEEDS NATIVE REVIEW
      policeLabel: '警察：{number}番',
    },
    lines: {
      heading: '話を聞いてもらう',
    },
    card: {
      call: '電話する',
      text: 'SMSで相談',
      chat: 'チャットで相談',
      callA11yLabel: '{name}に電話する',
      textA11yLabel: '{name}にSMSで相談',
      chatA11yLabel: '{name}にチャットで相談',
      open24: '24時間対応',
      hours: '{opens}–{closes}',
      reopens: '{time}から受付再開',
      openUntil: '{time}まで対応',
      openLongerOn10th: '毎月10日は朝8時から翌朝8時まで対応',
      language: '{language}で対応',
      charges: '通話料がかかります',
      free: '通話無料',
    },
    trust: {
      heading: '信頼できる人に話す',
      button: '信頼できる人にメッセージを送る',
      message: '時間があるときに、電話してもらえますか？',
      // Seima, 22 Dec 2026; checked by Dr. Fatima the same day; needs native review.
      messagesNotOpened: '「メッセージ」アプリを開けませんでした。信頼できる人に電話をかけるか、ほかのメッセージアプリを使ってみてください。',
    },
    footer: '{app}は、医療サービスや緊急通報サービスではありません。',
    fallback: {
      text: 'お住まいの地域の緊急番号に電話してください。',
      usually112: '多くの国では{number}です。',
      directory: 'お住まいの国の相談窓口を探す',
      directoryNote: 'ブラウザでfindahelpline.comを開きます。',
    },
    noCalls: {
      text: 'この端末からは電話をかけられません。別の電話からおかけください。',
      // RF-55 (Seima, 17 Dec): EN signed by Dr. Fatima 17 Dec. `copy` is the 7.1 draft (noun-ending button, like
      // 「SMSで相談」); screen readers read 「番号をコピー、{name}、{digits}」. `copied`: no 「。」. NEEDS NATIVE REVIEW
      copy: '番号をコピー',
      copied: '番号をコピーしました',
    },
    chat: {
      offline: 'インターネット接続が必要です',
    },
    country: {
      change: '国を変更する',
      title: '国を選ぶ',
      other: 'その他の国',
      useRegion: 'スマートフォンの地域設定を使う（{country}）',
      useRegionUnknown: 'スマートフォンの地域設定を使う',
      // Seima, 3 Dec: matches the final English; NEEDS NATIVE REVIEW (batch 7)
      otherShowing: '「その他の国」を選んだので、このページでは一般的な案内を表示しています。',
      name: {
        az: 'アゼルバイジャン',
        jp: '日本',
        us: 'アメリカ',
        gb: 'イギリス',
        ie: 'アイルランド',
        ca: 'カナダ',
        au: 'オーストラリア',
        in: 'インド',
      },
    },
    languageName: {
      en: '英語',
      ja: '日本語',
    },
    debug: {
      notVerified: '相談窓口リストは未確認です（開発版のみ）。',
    },
  },
  onboarding: {
    progress: 'ステップ{step}/{total}',
    progressA11yLabel: '全{total}ステップ中{step}ステップ目',
    // MOB-006 (Seima, 31 Dec 2026; batch 38 rows 7-8). NEEDS NATIVE REVIEW.
    storageError: {
      title: 'このスマートフォンに保存されている内容を、今は開けません',
      body: 'もう一度試すか、アプリを閉じてから開き直してください。それでも開けない場合は、スマートフォンに空き容量があるか確認してください。アプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。',
    },
    saveError: '最後の回答を保存できませんでした。もう一度お試しください。',
    welcome: {
      title: '健康で長生きにつながる習慣',
      body: '研究で健康と長生きにつながるとされる習慣を、100点満点のスコアひとつで。そして毎週、小さな一歩をひとつ。',
      signInLink: 'アカウントをお持ちの方',
    },
    why: {
      question: '何のために健康でいたいですか？',
      grandchildren: '孫の成長を見守りたい',
      independent: '自分のことは自分でしたい',
      travel: '旅行を楽しみたい',
      energy: 'もっと元気に過ごしたい',
      family: '家族の支えでいたい',
      other: 'その他',
      otherInputLabel: '理由',
      // RF-210, NEEDS NATIVE REVIEW: row 104.
      otherInputHelper: 'このスマートフォンにだけ保存されます。',
    },
    mainFocus: {
      title: 'いちばん良くしたいことは何ですか？',
      energy: 'もっと元気になりたい',
      sleep: 'よく眠りたい',
      stress: 'ストレスを減らしたい',
      fitness: '体力と筋力をつけたい',
      eating: '食事を整えたい',
      quitSmoking: 'たばこをやめたい',
      drinkLess: 'お酒を減らしたい',
      notSure: 'まだわからない',
    },
    consent: {
      title: '健康データは、あなたのものです',
      pointUse: 'スコアと提案をつくるためだけに使います。',
      pointAds: '広告には使いません。販売することもありません。',
      pointDelete: 'いつでもすべて削除できます。',
      // LEGAL: placeholder wording for every market until counsel gives the APPI text.
      checkbox: {
        default: 'スコアの計算のために、{app}が私の健康情報を取り扱うことに同意します。',
        eu: 'スコアの計算のために、{app}が私の健康情報を取り扱うことに同意します。',
        jp: 'スコアの計算のために、{app}が私の健康情報を取り扱うことに同意します。',
        az: 'スコアの計算のために、{app}が私の健康情報を取り扱うことに同意します。',
      },
      // LEGAL
      details: {
        what: '使うもの：このアプリでの回答と、読み取りを許可した健康データ。',
        where: '保存場所：このスマートフォンに暗号化して保存します。ログインするまで、スマートフォンの外には何も出ません。ただし、不具合レポートをオンにした場合は、そのレポートだけが送信されます。',
        howLong: '保存期間：ご自身で削除するまで。',
        rights: 'あなたが選べます：マイページでいつでもオフにしたり、データを書き出したり、削除したりできます。',
      },
      connectAppleHealth: 'ヘルスケアと連携する',
      connectHealthConnect: 'ヘルスコネクトと連携する',
      installHealthConnect: '歩数を自動で取り込むには、ヘルスコネクトをインストールしてください',
      installBody: 'Googleの無料アプリです。インストールしたら、この画面に戻ってきてください。続けて連携します。',
      openPlayStore: 'Google Playを開く',
      permissionDenied: '大丈夫です。ご自分で記録でき、あとでマイページから連携することもできます。',
      // NEEDS NATIVE REVIEW: RF-102, Seima's draft (17 Dec 2026) of the English Dr. Fatima signed 13 Dec; Dr. Fatima checked 17 Dec, #362
      // (native review batch 14 row 1). 「大丈夫です」 as `permissionDenied`; 「健康アプリ」 is
      // generic (G86 keeps 「ヘルスケア」 for Apple's app); no 「まだ」 or 「あとで」 (her ruling: nothing that assumes later agreement).
      noConsent:
        '大丈夫です。健康アプリのデータは読み込まず、スコアも計算しません。今日のチェックで記録した内容は、すべてこのスマートフォンだけに保存されます。この設定は、マイページからいつでも変更できます。',
      tickBoxError: '健康データと連携するには、チェックを入れてください。',
      // NEEDS NATIVE REVIEW: RF-102, Seima's draft (17 Dec 2026); Dr. Fatima checked 17 Dec, #362 (batch 14 row 2).
      // 「同意」 as the checkbox's 「同意します」 (row 78); plain-form button like 「もう一度試す」.
      notNow: '同意せずに続ける',
      saveError: '選択を保存できなかったため、連携していません。もう一度お試しください。',
      unsupported: 'このスマートフォンでは健康データをアプリと共有できません。代わりにご自分で記録できます。',
    },
    profile: {
      title: 'プロフィールの確認',
      note: '年齢に合わせて、公平にスコアを計算するために使います。',
      // NEEDS NATIVE REVIEW: RF-248, Seima's draft (31 Dec 2026); Dr. Fatima approved the meaning for team builds the same day.
      noteWithoutAgreement: 'どの項目もスキップできます。今後、健康情報の利用をオンにした場合に、スコアを公平に計算するのに役立ちます。',
      birthYear: '生まれた年',
      sex: '性別',
      sexFemale: '女性',
      sexMale: '男性',
      sexNotSay: '答えたくない',
      sexNotSayHint: '平均的な値をもとに計算します。',
      height: '身長',
      heightValue: '{value}\u00A0cm',
      weight: '体重',
      weightValue: '{value}\u00A0kg',
      wheelchair: '車いすを使っていますか？',
      hideWeight: '体重の数値を表示しない',
    },
    tobacco: {
      title: 'たばこやニコチン製品を使っていますか？',
      // NEEDS NATIVE REVIEW. HW, decision 35
      whyWeAskBody: 'たばこやニコチン製品を使わないことは、健康で長生きにつながるとされる習慣のひとつです。回答は「たばこなし」の項目に使われ、家族や仲間に共有されることはありません。',
      never: '使ったことがない',
      usedTo: '以前は使っていた',
      whenStopped: 'いつやめましたか？',
      stoppedUnder1: '1年以内',
      stopped1to5: '1〜5年前',
      stopped5to15: '5〜15年前',
      stoppedOver15: '15年より前',
      whichOnes: '何を使っていますか？',
      cigarettes: '紙巻きたばこ',
      vape: '電子たばこ（ベイプ）',
      hookah: '水たばこ（シーシャ）',
      heated: '加熱式たばこ',
      cigarsPipe: '葉巻・パイプ',
      // NR: Japanese needs a counter per product (本 for cigarettes); one key for now
      howMany: '1日におよそどのくらい使いますか？',
      quitOffer: 'あとで禁煙プランを試してみませんか？お手伝いします。',
      quitOfferYes: 'はい、あとで',
      quitOfferNo: 'いいえ、けっこうです',
      smokeAtHome: '家の中でたばこを吸う人はいますか？',
    },
    alcohol: {
      title: 'お酒は飲みますか？',
      // NEEDS NATIVE REVIEW. HW, decision 35
      whyWeAskBody: 'お酒を飲まない、または少量にとどめることは、健康で長生きにつながるとされる習慣のひとつです。回答は「お酒」の項目に使われ、家族や仲間に共有されることはありません。',
      noOrRarely: '飲まない・ほとんど飲まない',
    },
    baseline: {
      title: '2つのかんたんな質問',
      // NEEDS NATIVE REVIEW. HW, F4 wording (RF-12), the same as weekly review `quarterly.closePeople`. Avoids 「困ったとき」 (G44) and 「危機」.
      closePeople: '何か問題があったとき、頼れる人は何人いますか？',
      strengthDays: '筋力トレーニングをするのは週に何日ですか？',
      range: '{from}〜{to}',
      rangeA11yLabel: '{from}から{to}',
      orMore: '{count}以上',
      orMoreA11yLabel: '{count}以上',
    },
    checkIn: {
      faceA11yLabel: '{mood}、{total}段階中{position}番目',
    },
    firstScore: {
      loading: 'はじめのスコアを計算しています…',
      label: 'はじめのスコア',
      outOf100: '/ 100',
      areasLine: '{total}項目中{count}項目を記録済み',
      expectation: 'ここがスタートです。これから{days}日間で、ふだんのペースをつかみます。',
      a11yLabel: 'はじめのスコア、100点中{score}点。{total}項目中{count}項目を記録済み。',
      buildingLine: 'スコアを準備中',
      buildingHint:
        'スコアを表示するには、あと{missing, plural, other {#項目}}追加してください。追加していない項目があっても、スコアは下がりません。',
      buildingA11yLabel:
        'スコアはまだ表示されません。{total}項目中{count}項目を記録済み。スコアを表示するには、あと{missing, plural, other {#項目}}追加してください。',
      knownTitle: 'これまでにわかったこと',
      knownLevel: '{area}：{level}',
      knownFromSteps: '{area}：歩数から',
      firstStepTitle: '今週の最初の一歩',
      chooseLater: 'あとで選ぶ',
      noConsentTitle: '健康情報をオンにすると、スコアが表示されます',
      noConsentBody: 'スコアの計算には、健康情報の取り扱いへの同意が必要です。いま同意することも、あとでマイページから同意することもできます。',
      turnOnHealth: '健康情報をオンにする',
    },
    rhythm: {
      title: '毎日のリズム',
      checkInTime: '毎日のチェックは何時ごろにしますか？',
      morning: '朝（{time}）',
      evening: '夜（{time}）',
      pickedTimeLabel: 'チェックの時間',
      reviewDay: '週のふりかえりは何曜日にしますか？',
      lockApp: 'Face ID、指紋、またはPINでアプリをロックしますか？',
      // NEEDS NATIVE REVIEW: Seima's draft of the signed RF-10 English; Dr. Fatima checked it 12 Dec (#296); native review batch 10 row 6.
      notificationsPrimer:
        'お知らせは、ご自身で選んだものだけが届きます。文面は控えめで、ロック画面に個人的な内容は表示されません。',
    },
    save: {
      title: 'スコアを保存する',
      // NEEDS NATIVE REVIEW: step1-strings.md rows 91 to 93 (Seima); meaning checked by Dr. Fatima, 26 Dec 2026.
      body:
        'スコアと多くの回答をアカウントに保存するには、ログインしてください。新しいスマートフォンでログインすると、保存したスコアと回答が戻ります。一部の回答は、このスマートフォンにだけ残ります。',
      healthOff: {
        title: 'アカウントを作成',
        body: '健康情報の利用がオフになっているため、ログインしたあとも、回答はこのスマートフォンにだけ残ります。',
      },
      apple: 'Appleで続ける',
      google: 'Googleで続ける',
      email: 'メールアドレスで続ける',
      // LEGAL
      storageNote: 'データはEU内で暗号化して保存されます。',
      // NEEDS NATIVE REVIEW: Seima's draft (RF-09, ruling 2.2), the Azerbaijan market only; awaiting Dr. Fatima's AZ/JA check (batch 10 row 7).
      storageNoteAz: 'データは暗号化して保存されます。',
      finishError: '保存を完了できませんでした。回答はこのスマートフォンに残っています。もう一度お試しください。',
      // A build without a server: no sign-in, and the information is only on this phone.
      // NEEDS NATIVE REVIEW: Seima's draft (25 Dec 2026).
      phoneOnly: {
        title: '情報は、このスマートフォンにあります',
        body: 'ログインはまだご利用いただけません。当社には、情報のコピーはありません。',
        noRecovery: 'アプリを削除したり、このスマートフォンをなくしたりした場合、当社で情報を元に戻すことはできません。',
      },
    },
    signIn: {
      title: 'ログイン',
      body: 'お持ちのアカウントにログインします。',
      unavailable: 'ログインはまだご利用いただけません。戻って「次へ」をタップし、このスマートフォンで始めてください。',
    },
    // NEEDS NATIVE REVIEW: Gunduz's draft for the email code sign-in; Seima to check.
    emailSignIn: {
      emailLabel: 'メールアドレス',
      sendCode: 'コードを送信',
      codeSent: '{email}宛てにコードを送りました。届いたコードを入力してください。',
      codeLabel: 'メールに届いたコード',
      verify: 'ログイン',
      resend: '新しいコードを送信',
      invalidEmail: 'メールアドレスを確認して、もう一度お試しください。',
      rateLimited: '何度も試されたため、一時的に使えません。数分待ってから、もう一度お試しください。',
      sendFailed: 'コードを送れませんでした。インターネット接続を確認して、もう一度お試しください。',
      invalidCode: 'このコードは使えませんでした。確認するか、新しいコードを送信してください。',
      verifyFailed: 'ログインできませんでした。インターネット接続を確認して、もう一度お試しください。',
    },
  },
  // NEEDS NATIVE REVIEW: proposed by Sulaman for the developer-only screen; Seima to check.
  debugHealth: {
    title: 'ヘルスデータの確認',
    openLink: 'ヘルスデータの確認（テスト用）',
    intro: '端末テスト専用です。概要を共有しない限り、ヘルスデータはこの端末の外に出ません。',
    loading: 'ヘルスデータを読み込んでいます…',
    errorTitle: 'ヘルスデータを読み込めませんでした',
    errorBody: 'もう一度お試しください。繰り返し起きる場合は、端末テストシートに手順を記録してください。',
    buttons: {
      connect: 'ヘルスデータを連携する',
      install: 'ヘルスコネクトをインストール',
      openSettings: '設定を開く',
      retry: 'もう一度試す',
      reload: 'もう一度読み込む',
      share: '概要を共有',
    },
    sections: {
      access: 'アクセス',
      steps: '歩数（過去{days}日）',
      sleep: '睡眠（過去{days}日間）',
      sources: 'データの提供元',
      details: '詳細',
    },
    state: {
      granted: '連携済み',
      deniedOrUnknownIos: '連携されていないか、まだ記録がありません',
      deniedOrUnknownAndroid: '未連携',
      notInstalled: 'ヘルスコネクトがインストールされていません',
      unsupported: 'この端末では利用できません',
    },
    hints: {
      settings: 'アクセスは端末の設定で変更できます。',
      iosPrivacy: 'iPhoneはアクセスがオフかどうかをアプリに知らせないため、記録がない場合もこの表示になります。',
      install: 'Google Playからヘルスコネクトをインストールして、この画面に戻ってください。',
    },
    access: {
      stepsAllowed: '歩数：許可済み',
      stepsNotAllowed: '歩数：未許可',
      sleepAllowed: '睡眠：許可済み',
      sleepNotAllowed: '睡眠：未許可',
    },
    coverage: {
      daysWithSteps: '歩数の記録がある日：{total}日中{count}日（{percent}%）',
      daysAtLeast: '{threshold}歩以上の日：{total}日中{count}日（{percent}%）',
      nightsWithSleep: '睡眠の記録がある日：{total}日中{count}日（{percent}%）',
    },
    day: {
      steps: '{date}：{steps, plural, other {#歩}}',
      nothing: '{date}：記録なし',
    },
    night: {
      asleep: '{date}：睡眠{hours}時間{minutes}分',
      inBed: '{date}：ベッドで{hours}時間{minutes}分',
      nothing: '{date}：睡眠の記録なし',
    },
    sources: {
      steps: '歩数',
      sleep: '睡眠',
      stepsLine: '歩数：{names}',
      sleepLine: '睡眠：{names}',
      none: '見つかりません',
      builtInDevice: 'Apple端末（内蔵センサー）',
    },
    details: {
      platformIos: 'プラットフォーム：iOS（ヘルスケア）',
      platformAndroid: 'プラットフォーム：Android（ヘルスコネクト）',
      osVersion: 'システムのバージョン：{version}',
      appVersion: 'アプリのバージョン：{version}',
      timeZone: 'タイムゾーン：{timeZone}',
      readAt: '読み込み日時：{time}',
    },
    export: {
      title: '{app} ヘルスデータの確認',
      noDailyValues: '日ごとの値は含まれていません。',
    },
  },
  // NEEDS NATIVE REVIEW: Family tab (F10; Seima, 22 Dec 2026; docs/localisation/native-review-batch-17.md). JA of Dr.
  // Fatima's signed English (family.md 13). Rules: buddy = 「仲間」 (G64); the text adds 「さん」 after another person's
  // name, never after the reader's own (`name.shown`); "Family" in a sentence is the tab name, 「家族」タブ. Removing is
  // 「一覧から外す」, never 「仲間から外す」 (close to 仲間外れ, leaving someone out).
  family: {
    // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 8. Back-translation: "Healthy habits are easier to
    // keep up together with someone close to you."
    intro: '健康のための習慣は、身近な人と一緒だと続けやすくなります。',
    signInToInvite: 'ログインして仲間を招待する',
    inviteButton: '仲間を招待する',
    gotInvite: '招待を受け取りましたか？このスマートフォンで、もう一度リンクを開いてください。',
    limit: '仲間は5人までです。返事を待っている招待も、この人数に含まれます。',
    cancel: 'キャンセル',
    newTag: '新着',
    state: {
      updatesWhenOnline: '最新の情報は、インターネットにつながると表示されます。',
      signInForUpdates: '最新の情報を見るには、ログインしてください。',
      loadError: '仲間の一覧を読み込めませんでした。',
      updateError: '最新の情報を読み込めませんでした。',
    },
    buddy: {
      score: 'スコア {score}',
      scoreA11yLabel: '{name}さんのスコア、100点中{score}点',
      checkedIn: '今日のチェックが完了',
      // Not 「今週の目標：3日」, which would read as a target of 3 days.
      focusDays: '今週、目標に取り組んだ日：{count, plural, other {#日}}',
      acceptedInvite: '招待を受けてくれました',
      more: 'その他',
      moreA11yLabel: '{name}さんについてのその他の操作',
      // "From the list": the same button removes an expired invite.
      remove: '一覧から外す',
      block: 'ブロックする',
    },
    name: {
      yours: 'ご自分の名前',
      yoursHelper: 'この名前が仲間に表示されます。下の名前だけでも、ニックネームでもかまいません。',
      theirs: '相手の名前',
      errorEmpty: '先に名前を入力してください。',
      errorLong: '40文字以内で入力してください。',
      errorCharacters: '名前に「/」や「@」は使えません。',
      shown: '仲間に表示される名前：{name}',
      change: '名前を変更する',
      save: '保存する',
      remove: '名前を削除する',
    },
    invite: {
      linkNote: 'リンクを使えるのは1人だけで、7日間有効です。',
      countryNote: '仲間の機能は、一部の国ではご利用いただけません。そのため、相手によってはリンクを使えないことがあります。',
      share: 'リンクを送る',
      // From one person to another. A space before the link, so messaging apps recognise it.
      shareMessage: 'アプリ「{app}」で、一緒に応援し合いませんか？ {link}',
      createError: '招待を作成できませんでした。インターネット接続を確認してください。',
      pending: '{name}さんの返事を待っています',
      shareAgain: 'リンクをもう一度送る',
      cancel: '招待を取り消す',
      expired: '{name}さんへの招待は、期限が切れました',
      again: 'もう一度招待する',
      againA11yLabel: '{name}さんをもう一度招待する',
      removeA11yLabel: '{name}さんへの招待を一覧から外す',
      signInFirst: '招待を見るには、ログインしてください。',
      received: '{name}さんから、健康仲間へのお誘いが届きました',
      nothingShared: '招待を受けると、{name}さんにご自分の名前が表示されます。ご自分でオンにしない限り、ほかの情報は共有されません。',
      accept: '招待を受ける',
      decline: 'いいえ、けっこうです',
      declineNote: 'お断りになっても、{name}さんにお知らせすることはありません。',
      unavailable: 'この招待は、もう使えません。新しい招待を送ってもらってください。',
      own: 'これは、ご自分で作った招待です。お知り合いに送ってください。',
      already: '{name}さんとは、すでに仲間です。',
      full: '仲間は5人までです。招待を受けるには、仲間を1人一覧から外すか、送った招待を1つ取り消してください。',
      openErrorOffline: '招待を開けませんでした。インターネット接続を確認してください。',
      openError: '招待を開けませんでした。少し待ってから、もう一度お試しください。',
    },
    share: {
      title: '共有する内容',
      titleFor: '{name}さんと共有する内容',
      score: 'スコア',
      checkInDone: '今日のチェックの完了',
      focusProgress: '今週の目標の進み具合',
      row: '{name}さん・{items}',
      nothing: 'まだありません',
      separator: '、',
      rowA11yLabel: '{name}さん。共有している内容：{items}',
      rowNothingA11yLabel: '{name}さん。まだ何も共有していません',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 69. Back-translation: "Your answers about
      // tobacco, e-cigarettes, alcohol, mood, weight and health numbers are never visible to your buddies. Part of your
      // score is worked out from these answers, but what buddies see is only the number."
      neverShared:
        'たばこ、電子たばこ、お酒、気分、体重、健康の数値についての回答が、仲間に見えることはありません。スコアの一部はこれらの回答をもとに計算されますが、仲間に見えるのは数字だけです。',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 70. Back-translation: "Progress on this week's
      // focus shows only the number of days; what the focus is, is never visible. While the focus is Smoke-free, Alcohol,
      // Mood, Body or Health numbers, it isn't shared."
      focusNote:
        '今週の目標の進み具合で見えるのは日数だけで、目標の内容が見えることはありません。目標が「たばこなし」「お酒」「気分」「体格」「健康の数値」のいずれかの間は、共有されません。',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 71. Back-translation: "Because use of your health
      // information is off, sharing is off too. To share again, turn use of health information on, then choose what to
      // show each buddy."
      healthOff:
        '健康情報の利用がオフになっているため、共有もオフになっています。もう一度共有するには、健康情報の利用をオンにしてから、仲間ごとに見せる内容を選んでください。',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 72. Back-translation: "Sharing is paused until you
      // answer the updated consent text about health information."
      agreementPaused: '更新された健康情報の同意文にお答えいただくまで、共有は一時停止しています。',
      readAgreement: '同意文を読む',
      updatePaused: 'アプリを更新するまで、共有は一時停止しています。',
      updateToShare: 'これを共有するには、アプリを更新してください。',
      offPending: 'インターネットにつながるまで、{name}さんにはまだこれが見える可能性があります。',
      offPendingSignIn: 'ログインするまで、{name}さんにはまだこれが見える可能性があります。',
      endPending: 'インターネットにつながるまで、{name}さんには共有した内容がまだ見える可能性があります。',
      endPendingSignIn: 'ログインするまで、{name}さんには共有した内容がまだ見える可能性があります。',
      healthOffPending: 'インターネットにつながるまで、仲間には共有した内容がまだ見える可能性があります。',
      healthOffPendingSignIn: 'ログインするまで、仲間には共有した内容がまだ見える可能性があります。',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 120. Back-translation: "Because you changed the
      // country, sharing is off. To share again, first agree to the consent text about health information. After that,
      // choose what to show each buddy."
      countryChanged:
        '国を変更したため、共有はオフになっています。もう一度共有するには、まず健康情報の同意文に同意してください。そのあと、仲間ごとに見せる内容を選んでください。',
    },
    // 「仲間の機能」 (the buddies feature): 「仲間は利用できません」 alone would be about the people.
    closed: {
      body: 'お住まいの国では、仲間の機能をご利用いただけません。アプリのほかの機能は、これまでどおり使えます。',
      updateFirst: '「家族」を使うには、アプリを更新してください。',
      notEverywhere: '仲間の機能は、一部の国ではご利用いただけません。',
    },
    // G66-G68. The three texts go from one person to another; register is question 1 in batch 17.
    cheer: {
      button: '応援する',
      title: '{name}さんを応援する',
      wellDone: 'すごいですね',
      keepGoing: 'その調子です',
      thinkingOfYou: 'いつも気にかけています',
      heart: 'ハートを送る',
      sent: '応援を送りました',
      waiting: 'インターネットにつながると送られます',
      waitingSignIn: 'ログインすると送られます',
      error: '応援を送れませんでした。',
      received: '応援が届きました：{cheer}',
      receivedHeart: 'ハートが届きました',
    },
    remove: {
      title: '{name}さんを一覧から外しますか？',
      body: '{name}さんとの仲間としてのつながりが終わり、お互いの共有も止まります。{name}さんにメッセージは届きません。',
    },
    block: {
      title: '{name}さんをブロックしますか？',
      body: '{name}さんとの仲間としてのつながりが終わり、お互いの共有も止まります。ブロックを解除するまで、お互いへの招待は使えません。{name}さんにメッセージは届きません。',
    },
    blocked: {
      title: 'ブロック中の人',
      note: 'ブロックを解除しても、仲間には戻りません。お互いに、あらためて招待できます。',
      noName: 'ブロックした人',
      unblock: 'ブロックを解除する',
      unblockA11yLabel: '{name}さんのブロックを解除する',
      unblockNoNameA11yLabel: 'ブロックした人のブロックを解除する',
    },
  },
  // The health-data consent screen's own button and tick-box line (MF-14), split from `aiConsent` with the same
  // text, so either screen can change without the other. AZ and JA are the `aiConsent` translations.
  healthConsent: {
    tickBoxError: '続けるには、チェックを入れてください。',
    agree: '同意して続ける',
    // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW.
    updateApp: {
      title: 'スコアを引き続き使うには、アプリを更新してください',
      // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 112. Back-translation: "The consent text about
      // health information has changed, but this version of the app can't show the new text. Until you update the app,
      // your score is paused. Records you've already saved stay as they are."
      body: '健康情報の同意文が変わりましたが、このバージョンのアプリでは新しい同意文を表示できません。アプリを更新するまで、スコアは一時停止しています。すでに保存した記録はそのまま残ります。',
      open: '{store}を開く',
    },
    // The other reasons to ask again (RF-156). For counsel. All after the first clause is word for word `countryChanged`.
    // HW checked by Dr. Fatima 23 Dec 2026 (RF-156). NEEDS NATIVE REVIEW. Back-translation: "Because this consent text
    // has changed, we're asking you again whether you agree. Until you agree, the score is paused."
    changed: 'この同意文が変わったため、同意するかどうかをあらためておたずねしています。ご同意いただくまで、スコアは一時停止しています。',
    // After a country change (RF-130). For counsel. The words in quotes are the button, `onboarding.consent.notNow`.
    // HW checked by Dr. Fatima 23 Dec 2026 (RF-130). NEEDS NATIVE REVIEW. Back-translation: "Because you changed the
    // country you live in, we're asking you again whether you agree. Until you agree, the score is paused."
    countryChanged:
      'お住まいの国を変更したため、同意するかどうかをあらためておたずねしています。ご同意いただくまで、スコアは一時停止しています。',
    // HW checked by Dr. Fatima 23 Dec 2026 (RF-130). NEEDS NATIVE REVIEW. Back-translation: "If you tap Continue without
    // agreeing, the use of health information is turned off. If AI reading is on, it is turned off too. If you won't
    // answer now and will answer another time, close this screen."
    countryDeclineNote:
      '「同意せずに続ける」をタップすると、健康情報の利用はオフになります。AIによる読み取りがオンの場合は、それもオフになります。今は答えず、別のときに答える場合は、この画面を閉じてください。',
  },
  // NEEDS NATIVE REVIEW, LEGAL: Dr. Fatima's drafts from snap-confirm 15.6 for Seima and the native reviewer, split
  // into `lead` and `body` at the bold words (the full-width colon stays with the lead). `agree` is the button named
  // in her `statement` draft. Seima reviewed them (30 Nov 2026) and translated `saveError` and the `more` page; the
  // `more` text goes into the privacy policy's AI section.
  // RF-05 (consent text 0.2, Seima 12 Dec 2026, batch 11): `intro`, `what.body`, `kept.body`, `statement`,
  // `statementCheckbox`, `more.sent.body` and `more.howLong.body` redone from Dr. Fatima's signed English (rulings 2.1).
  // No 「録音」 anywhere: no audio is recorded or sent. Waits for her JA check, then the native legal reader.
  aiConsent: {
    title: '写真や声での記録にはAIを使います',
    intro: '食事の写真や検査結果の用紙、話したり入力したりした内容のテキストを読み取るために、AIサービスに送ります。',
    who: {
      lead: '読み取る会社：',
      body: '当社が委託しているAI企業、{AI_VENDOR_NAME}です。読み取りは{AI_REGION}で行います。',
    },
    what: {
      lead: '読み取る内容：',
      body: '送ったものだけです。食べ物、飲み物、活動、検査結果の用紙の数値を読み取ります。気分を判断することはなく、音声そのものを受け取ることもありません。',
    },
    kept: {
      lead: '保存されるもの：',
      body: '写真・ファイル・テキストは、読み取り後すぐに削除されます。当社も{AI_VENDOR_NAME}も保存せず、AIの学習にも使いません。保存するのは、ご自身で確認して確定した内容だけです。',
    },
    lab: {
      lead: '検査結果の用紙：',
      body: 'AIには用紙全体が見えるため、お名前も含まれることがあります。撮影の前にお名前を隠すこともできます。保存されるのは、確定した数値だけです。',
    },
    choice: {
      lead: '選べます：',
      body: 'いつでも、食べ物を選んだり数値を入力したりして記録できます。この設定は、マイページ →「プライバシーとデータ」でいつでもオフにできます。',
    },
    readMore: '詳しく見る',
    // Seima-reviewed, needs native legal reader (consent ruling 4, 1 Dec 2026). 「いずれも」 makes the health
    // information phrase cover the whole list, not only lab reports.
    statement:
      '「同意して続ける」をタップすると、上記のとおり、{app}が食事の写真、読み取り用に話したり入力したりしたテキスト、検査結果の用紙（いずれも健康情報が含まれる場合があります）を、読み取りのために{AI_VENDOR_NAME}に送ることに同意します。',
    // Seima-reviewed, needs native legal reader (consent ruling 2). Per market, not per language, so JA needs it too.
    // The Azerbaijan checkbox variant: the agreement line as the box's label (consent ruling 2).
    statementCheckbox:
      '上記のとおり、{app}が食事の写真、読み取り用に話したり入力したりしたテキスト、検査結果の用紙（いずれも健康情報が含まれる場合があります）を、読み取りのために{AI_VENDOR_NAME}に送ることに同意します。',
    tickBoxError: '続けるには、チェックを入れてください。',
    agree: '同意して続ける',
    decline: {
      lab: '数値を入力する',
    },
    changed: 'AIによる読み取りの方法が変わりました。引き続き使うには、内容を確認して、あらためて同意してください。',
    // RF-172 (Dr. Fatima, 2 Jan 2027): for team builds; NEEDS NATIVE REVIEW (batch 51).
    countryChanged:
      'お住まいの国を変更したため、同意するかどうかをあらためておたずねしています。ご同意いただくまで、AIによる読み取りはオフのままです。',
    saveError: '選択を保存できませんでした。もう一度お試しください。',
    more: {
      title: 'AIによる読み取りのしくみ',
      why: {
        lead: 'AIを使う理由：',
        body: '食事や飲み物、検査結果の用紙を、数秒で記録できるようにするためです。AIによる読み取りは任意で、どの記録もタップや入力でつけられます。',
      },
      sent: {
        lead: '送られるもの：',
        body: '写真またはファイル、あるいは読み取り用に話したり入力したりしたテキストと、アプリの言語です。お名前、メールアドレス、スコア、ヘルスケアやヘルスコネクトのデータは送られません。検査結果の用紙の写真には、用紙に印刷されている内容がすべて写ります。',
      },
      whoWhere: {
        lead: '委託先と場所：',
        body: '{AI_VENDOR_NAME}（{AI_VENDOR_ADDRESS}）です。ほかの目的での利用を認めない契約（データ処理契約）に基づき、送られた内容を{AI_REGION}で処理します。{TRANSFER_LINE_IF_NEEDED}',
      },
      howLong: {
        lead: '保存期間：',
        body: '写真・ファイル・テキストは、読み取り後すぐ（通常1分以内）に、当社のサーバーと{AI_VENDOR_NAME}の両方で削除されます。アカウントに保存されるのは、確定した内容だけです。検査結果の用紙の写真やファイルは、数値の読み取りだけに使い、そのあと削除します。アプリが、スマートフォンやアカウントにコピーを残すことはありません。AI記録の回数（日付、種類、ご利用のプラン、読み取れたかどうか。内容は含みません）は、1日の上限の管理とお問い合わせへの対応のため、35日間保存します。',
      },
      rights: {
        lead: '権利について：',
        body: 'マイページ →「プライバシーとデータ」で、いつでもオフにできます。オフにすると新しい読み取りはすぐに止まりますが、すでに行われた読み取りが取り消されるわけではありません。確定した記録は、ご自身で記録やアカウントを削除するまで残ります。',
      },
      legal: {
        lead: '法的根拠：',
        body: 'ご本人の明示的な同意です。{MARKET_LEGAL_LINE}',
      },
    },
  },
  // NEEDS NATIVE REVIEW, LEGAL: Dr. Fatima's drafts (snap-confirm 15.6), reviewed by Seima; `title` from her `choice`
  // draft. `on`, `off` and `loadError` by Seima.
  // F15 app lock. Seima, 1 Dec 2026 (inventory 600-604; G104, G105; needs native review).
  appLock: {
    title: 'アプリ「{app}」はロックされています',
    unlock: 'ロックを解除する',
    stillLocked: 'まだロックされています。もう一度試すには、「ロックを解除する」をタップしてください。',
    needsScreenLock: 'アプリのロックを使うには、先にスマートフォンの画面ロックを設定してください。',
    turnedOffNotice:
      'このスマートフォンに現在、画面ロックが設定されていないため、アプリのロックはオフになっています。画面ロックを設定したあと、マイページから、またオンにできます。',
  },
  me: {
    // RF-154 (permissions 7.1): the step that connects Apple Health or Health Connect after setup.
    // HW checked by Dr. Fatima 23 Dec 2026. NEEDS NATIVE REVIEW. Back-translations: native-review-batch-20.md.
    connectHealth: {
      title: '歩数と睡眠のデータを取り込む',
      body: 'スコアと提案をつくるために、{healthApp}から歩数と睡眠のデータを読み込みます。{healthApp}のデータを変更することはありません。',
      next: 'このあと、共有するデータを選ぶ画面がスマートフォンに表示されることがあります。',
      connected:
        '{healthApp}から歩数と睡眠のデータが共有されると、ホームに表示されます。何も表示されない場合は、{healthApp}を開いて、{appIcon}が許可されているか確認してください。',
    },
    privacy: {
      title: 'プライバシーとデータ',
      // NEEDS NATIVE REVIEW: RF-05, Dr. Fatima's signed English (#302), Seima 12 Dec 2026 (batch 11 rows 9-10, LEGAL).
      // 「テキスト」, never 「音声」: no audio is sent. The row name is repeated in `healthOff.aiLine` (G91).
      aiReading: 'AIによる写真・テキストの読み取り',
      aiReadingHelper:
        '食事の写真、検査結果の用紙、話したり入力したりした内容のテキストは、{AI_VENDOR_NAME}が読み取ります。',
      on: 'オン',
      off: 'オフ',
      loadError: 'この設定を読み込めませんでした。',
      // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW.
      shareHelper: '仲間ごとに、見せる内容を選べます。',
      // RF-130 (Seima, 22 Dec 2026; docs/localisation/native-review-batch-18.md). NEEDS NATIVE REVIEW. Country names as in
      // `help.country.name`.
      country: {
        row: 'お住まいの国',
        // HW checked by Dr. Fatima 22 Dec 2026 (RF-130), batch 18 row 2. Back-translation: "This setting decides
        // which consent text about health information is shown. At first it is decided from the smartphone's region setting,
        // and never from your current location. The country setting in Need help is separate from this."
        body: 'この設定によって、表示される健康情報の同意文が決まります。最初はスマートフォンの地域設定をもとに決まり、現在地をもとに決まることはありません。「困ったときは」の国の設定は、これとは別です。',
        eu: 'EU（欧州連合）、ノルウェー、アイスランド、リヒテンシュタイン、スイスのいずれか',
        uk: 'イギリス',
        us: 'アメリカ',
        jp: '日本',
        az: 'アゼルバイジャン',
        ww: 'その他の国',
        change: '国を変更する',
        readAgreement: '同意文を読む',
        cancel: 'キャンセル',
        // HW checked by Dr. Fatima 23 Dec 2026 (RF-130). NEEDS NATIVE REVIEW. Back-translation: "Change the country you
        // live in?"
        confirmTitle: 'お住まいの国を変更しますか？',
        // HW checked by Dr. Fatima 23 Dec 2026 (RF-130). NEEDS NATIVE REVIEW. Back-translation: "The consent text about
        // health information may be different in the country you chose, so we'll ask you again whether you agree. Until
        // you agree, the score is paused."
        confirmBody:
          '選んだ国では健康情報の同意文が異なる場合があるため、同意するかどうかをあらためておたずねします。ご同意いただくまで、スコアは一時停止します。',
        // RF-172 (Dr. Fatima, 2 Jan 2027): for team builds; NEEDS NATIVE REVIEW (batch 51). Only while AI reading is on.
        confirmAiReading:
          'AIによる読み取りもオフになります。次に使うときに、同意するかどうかをあらためておたずねします。',
      },
      paused: '一時停止中',
      // HW checked by Dr. Fatima 22 Dec 2026 (RF-130), batch 18 row 11. Back-translation: "Until you answer the
      // consent text about health information, the score is paused."
      healthPaused: '健康情報の同意文にお答えいただくまで、スコアは一時停止しています。',
      // HW checked by Dr. Fatima 23 Dec 2026 (RF-130). NEEDS NATIVE REVIEW. Back-translation: "The score is paused.
      // Update the app first, then answer the consent text about health information."
      healthPausedUpdate: 'スコアは一時停止しています。先にアプリを更新してから、健康情報の同意文にお答えください。',
      // RF-170. HW checked by Dr. Fatima 2 Jan 2027, for team builds. NEEDS NATIVE REVIEW (batch 54). Back-translation:
      // "AI reading is paused too. When you agree to the consent text about health
      // information, it turns on again."
      aiReadingPaused: 'AIによる読み取りも一時停止しています。健康情報の同意文に同意すると、またオンになります。',
      // The first sentence of the line above. NEEDS NATIVE REVIEW with it.
      aiReadingPausedUpdate: 'AIによる読み取りも一時停止しています。',
      // F15 app lock row. Seima, 1 Dec 2026 (inventory 605, 606; needs native review). 「1分以上」: it locks at 60 s.
      appLock: {
        row: 'アプリのロック',
        helper: 'アプリを開いたときや、1分以上離れてから戻ったときに、スマートフォンの画面ロックを求めます。',
      },
      // RF-196, DRAFT by Gunduz, 25 Dec 2026: for Seima, then NEEDS NATIVE REVIEW (LEGAL). `details.where` has the same words.
      crashReports: {
        row: '不具合レポート',
        title: '不具合レポートを送信しますか？',
        body: 'アプリが突然終了した場合や、何かを読み込めなかったり保存できなかったりした場合に、日時、アプリのバージョン、iPhoneかAndroidか、OSのバージョン、エラーの種類、アプリのプログラムのどこで起きたかを送信します。回答や健康情報を送信することは、決してありません。当社が利用するEU内の不具合レポートサービスは、送信時にお使いのIPアドレス（インターネット上の住所にあたる番号）を確認できますが、保存はしません。レポートは30日後に削除されます。マイページでオフにできます。',
      },
      // Seima, 2 Dec 2026 (other-screens "Export my data"; AI draft, needs native review; `notProtected` LEGAL, HW).
      // 「書き出す」 as in onboarding `consent.rights`. No 「すべて」 in the helper (Dr. Fatima H2).
      // `linkWords` = the words inside both `exportLine` values, exactly once.
      export: {
        row: 'データを書き出す',
        helper: 'アプリが保存している、あなたについての情報を1つのファイルにまとめます。',
        notProtected: 'ファイルを共有したり保存したりすると、アプリによる保護はなくなります。ファイルを持っている人は誰でも中身を読めます。',
        preparing: 'ファイルを準備しています…',
        failed: 'ファイルを準備できませんでした。何も変更されていません。',
        authReason: 'データを書き出すには、ご本人であることを確認してください。',
        linkWords: 'データを書き出して',
        // In the exported file itself (RF-224). By Seima; meaning approved by Dr. Fatima, 1 Jan 2027; needs native review.
        sleepSyncNote:
          'sleep_sync：この夜の寝た時間と起きた時間が、アカウントにあるかどうかを示します。0 = 送るものはありません。1 = 送信を待っている変更があります。2 = これらの時間は、まだアカウントにない可能性があります。',
      },
      // Seima-reviewed, needs native legal reader (consent ruling 3, Halimat's English, 1 Dec 2026). `healthDataHelper`
      // is onboarding `consent.pointUse`; `confirm` and `cancel` follow G95, like `aiOff`.
      healthData: 'スコアに使う健康情報',
      healthDataHelper: 'スコアと提案をつくるためだけに使います。',
      healthOff: {
        title: '健康情報の利用をオフにしますか？',
        body: 'スコア、各項目のレベル、週のふりかえりはオフになります。すでに保存した記録はそのまま残ります。マイページから、またオンにできます。',
        // From F15 (decision 51; inventory row 586).
        bodyWithDelete:
          'スコア、各項目のレベル、週のふりかえり、健康の数値はオフになり、{healthApp}から歩数と睡眠のデータを読み込むこともなくなります。共有している相手にも、スコアは表示されなくなります。すでに保存した記録はこのスマートフォンに残りますが、使われることはありません。マイページから、保存した記録を削除することも、またオンにすることもできます。',
        // HW checked by Dr. Fatima 22 Dec 2026 (F10), batch 17 row 109. `bodyWithDelete` without the sentence about
        // people you share with; every other word is the same. NEEDS NATIVE REVIEW.
        bodyWithDeleteNoBuddies:
          'スコア、各項目のレベル、週のふりかえり、健康の数値はオフになり、{healthApp}から歩数と睡眠のデータを読み込むこともなくなります。すでに保存した記録はこのスマートフォンに残りますが、使われることはありません。マイページから、保存した記録を削除することも、またオンにすることもできます。',
        // Its own paragraph, only while AI reading is on.
        // NEEDS NATIVE REVIEW: RF-05, Dr. Fatima's signed English (#302), Seima 12 Dec 2026 (batch 11 row 11, LEGAL).
        aiLine: 'AIによる写真・テキストの読み取りもオフになります。',
        confirm: 'オフにする',
        cancel: 'オンのままにする',
        // RF-226 (architecture 5.3.13): a dialog on Home, with `common.ok`, when two answers differ and the app can't tell which
        // came last.
        // NEEDS NATIVE REVIEW: RF-226, Dr. Fatima, 27 Dec 2026, for team builds (LEGAL).
        answersDiffer:
          '健康情報の利用について、いただいた回答の中に、内容の異なるものがありました。念のため、健康情報の利用をオフにしました。すでに保存した記録はそのまま残りますが、オフの間は、スコアや提案に使われません。マイページから、保存した記録を削除することも、健康情報の利用をまたオンにすることもできます。',
      },
      aiOff: {
        title: 'AIによる読み取りをオフにしますか？',
        // NEEDS NATIVE REVIEW: RF-05, Dr. Fatima's signed English (#302), Seima 12 Dec 2026 (batch 11 row 8, LEGAL).
        body: '写真、検査結果の用紙、話したり入力したりした内容のテキストは、読み取りのために送られなくなります。すでに保存した記録はそのまま残ります。食べ物を選んだり数値を入力したりして、これまでどおり記録できます。',
        confirm: 'オフにする',
        cancel: 'オンのままにする',
      },
      // F15. `deleteHealth`: Seima's JA from the string inventory, rows 587-597 (needs native legal reader).
      deleteHealth: {
        row: '健康情報を削除する',
        rowHelper: 'アカウントと設定は残ります。',
        title: '健康情報を削除しますか？',
        intro: 'この操作で、健康情報がこのスマートフォンから削除されます。アカウントは残るので、アプリは引き続きお使いいただけます。',
        // RF-08 (Seima, 6 Dec 2026): JA of Dr. Fatima's signed EN (#233). Needs her JA check, then a native and legal
        // reader. 「お使いのほかのスマートフォン」 stays only while the health erase reaches other phones (F15 checklist 9).
        introSignedIn:
          'この操作で、健康情報がこのスマートフォン、お使いのほかのスマートフォン、当社のサーバーから削除されます。アカウントは残るので、アプリは引き続きお使いいただけます。',
        // HW checked by Dr. Fatima 23 Dec 2026 (RF-162). NEEDS NATIVE REVIEW, LEGAL until counsel. Back-translation:
        // On the other phones you use, your health information is deleted when you next open the app while signed in
        // and connected to the internet. If you are giving a phone to someone, first delete the app from the phone
        // you are giving away.
        otherPhonesSignedIn:
          'お使いのほかのスマートフォンでは、ログインした状態で、インターネットにつながっているときに、次にアプリを開くと、健康情報が削除されます。スマートフォンを人に譲る場合は、先に、譲るほうのスマートフォンからアプリを削除してください。',
        deletedTitle: '削除されるもの',
        deleted: {
          answers: '今日のチェック、週のふりかえり、その他の質問への回答',
          logs: '記録した食事、活動、ちょっといい習慣',
          numbers: '追加した健康の数値、検査結果の用紙、腹囲、体重',
          fromHealthApp: '{healthApp}から取り込んだ歩数・睡眠などのデータ',
          tobacco: 'たばこに関する回答と禁煙プラン',
          wheelchair: '車いすの使用についての回答',
          focusAndWhy: 'いちばん良くしたいことと、何のために健康でいたいか',
          history: 'これまでのスコアと週ごとの目標の履歴',
        },
        keptTitle: '残るもの',
        kept: {
          account: 'アカウントと、ご利用中の有料プラン。削除しても、有料プランは解約されません。',
          profile: '生まれた年、性別、身長、ふだんの1日',
          // RF-299. NEEDS NATIVE REVIEW (batch 40).
          settingsNoBuddies: '設定とお知らせ',
          settings: '設定、お知らせ、仲間',
          // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW.
          settingsAndSharing: '設定、お知らせ、仲間と、仲間に共有すると選んだ内容',
          choices: '同意したことと、オフにしたことの記録。ご希望どおりに対応したことを示すために保管します。',
          healthApp: '{healthApp}のデータすべて。削除するのは、このアプリに取り込んだ分だけです。',
        },
        // Decision 58, Round 20 (Seima, inventory 592): 「睡眠は今から、歩数は次の午前0時から」. No 「明日」: wrong after midnight.
        restartLine:
          'スコアはもう一度はじめから計算されます。{healthApp}から、睡眠のデータは今から、歩数のデータは次の午前0時からの分を、再び取り込みます。これを止めたい場合は、先に健康情報の利用をオフにしてください。',
        exportLine: '控えを残したい場合は、先にデータを書き出してください。',
        undoLine: 'この操作は取り消せません。',
        continue: '次へ',
        cancel: 'キャンセル',
        confirmTitle: '健康情報を今すぐ削除しますか？',
        confirmBody: 'このスマートフォンからすぐに削除されます。この操作は取り消せません。',
        // HW checked by Dr. Fatima 23 Dec 2026 (RF-162). NEEDS NATIVE REVIEW, LEGAL until counsel. Back-translation:
        // It is deleted from this phone and our servers straight away. It is also deleted from backups within 30
        // days. This action can't be undone.
        confirmBodySignedIn:
          'このスマートフォンと当社のサーバーから、すぐに削除されます。バックアップからも、30日以内に削除されます。この操作は取り消せません。',
        confirm: '削除する',
        keep: '残しておく',
        working: '健康情報を削除しています…',
        doneTitle: '健康情報を削除しました',
        doneBody: 'アカウントと設定はそのまま残っています。いつでも、また記録をはじめられます。',
        // Signed in added 23 Dec 2026 (RF-162; Dr. Fatima approved the English and checked the JA). NEEDS NATIVE
        // REVIEW, LEGAL until counsel. Back-translation: Your health information has been deleted from this phone.
        // When the app is next open on this phone while signed in, and it is connected to the internet, it is deleted
        // from our servers. Within 30 days after that, it is also deleted from backups. Health information you add on
        // another phone before it is deleted from our servers is deleted too.
        doneServerPending:
          '健康情報をこのスマートフォンから削除しました。次に、このスマートフォンで、ログインした状態でアプリが開いていて、インターネットにつながっているときに、当社のサーバーから削除されます。その後30日以内に、バックアップからも削除されます。当社のサーバーから削除される前に、ほかのスマートフォンで追加した健康情報も削除されます。',
        // RF-183 (Seima, 25 Dec 2026; batch 22 rows 1-2). Meaning checked by Dr. Fatima, 25 Dec 2026. NEEDS NATIVE REVIEW,
        // LEGAL until counsel. The short version is the same text without its last sentence; change both together.
        doneExportLeft: '個人情報を書き出したファイルの、アプリ内のコピーを、まだこのスマートフォンから削除できていません。次に起動したときに、アプリがもう一度削除を試みます。アプリそのものをスマートフォンから削除した場合も、このコピーは削除されます。',
        doneExportLeftServerPending: '個人情報を書き出したファイルの、アプリ内のコピーを、まだこのスマートフォンから削除できていません。次に起動したときに、アプリがもう一度削除を試みます。',
        // RF-158, RF-183 (Seima, 25 Dec 2026; batch 22 rows 3-4). Meaning checked by Dr. Fatima, 25 Dec 2026. NEEDS NATIVE
        // REVIEW, LEGAL until counsel. The short version is the same text without its last sentence; change both together.
        donePhotoLeft: 'AIによる読み取りに使った写真を、まだこのスマートフォンから削除できていません。次に起動したときに、アプリがもう一度削除を試みます。アプリそのものをスマートフォンから削除した場合も、写真は削除されます。',
        donePhotoLeftServerPending: 'AIによる読み取りに使った写真を、まだこのスマートフォンから削除できていません。次に起動したときに、アプリがもう一度削除を試みます。',
        // RF-183 (Seima, 25 Dec 2026; batch 22 row 5). Meaning checked by Dr. Fatima, 25 Dec 2026. NEEDS NATIVE REVIEW,
        // LEGAL until counsel. As `doneServerPending` without its first sentence; change both together.
        doneServerPendingFileLeft: '健康情報は、次に、このスマートフォンで、ログインした状態でアプリが開いていて、インターネットにつながっているときに、当社のサーバーから削除されます。その後30日以内に、バックアップからも削除されます。当社のサーバーから削除される前に、ほかのスマートフォンで追加した健康情報も削除されます。',
        doneOffLine: 'スコアはオフのままです。マイページから、またオンにできます。',
        done: '完了',
        failedTitle: '健康情報は削除されませんでした',
        failedBody: '何らかの理由で完了できなかったため、何も変更されていません。もう一度お試しください。',
        retry: 'もう一度試す',
        notNow: 'あとで',
      },
      // NEEDS NATIVE LEGAL REVIEW. Seima's JA of Halimat's final English (other-screens section 3; Dr. Fatima 9.5,
      // Round 20), inventory 610-619 and 620-631. "our servers" = 「当社のサーバー」 as in `aiConsent`. List items are noun
      // phrases with no full stop. Unchanged keys keep their earlier translations.
      deleteAccount: {
        row: 'アカウントを削除する',
        title: 'アカウントを削除しますか？',
        intro: 'この操作で、{app}がこのスマートフォンに保存したデータがすべて削除されます。そのあと、アプリは最初の画面からはじまります。',
        introSignedIn:
          'この操作で、アカウントとその中のすべてのデータが、このスマートフォンと当社のサーバーから削除されます。そのあと、アプリは最初の画面からはじまります。',
        storeNotice: 'アカウントを削除しても、有料プランは解約されません。お支払いを止めるには、先に{store}で解約してください。',
        storeNoticeAnyStore:
          '有料プランをご利用中の場合、アカウントを削除しても解約されません。お支払いを止めるには、削除する前に、購入したストアで解約してください。',
        storeApple: 'App Store',
        storeGoogle: 'Google Play',
        manageSubscription: '{store}のサブスクリプションを開く',
        familyPayerLine: 'ファミリープランは終了し、参加しているご家族は無料プランに戻ります。ご家族ご自身の情報は削除されません。',
        deletedTitle: '削除されるもの',
        deleted: {
          account: 'アカウントとログイン情報',
          health: '健康情報、スコアの履歴、今日のチェックの回答、日々の記録',
          profile: 'お知らせやアプリのロックを含む、プロフィールと設定',
          buddies: '仲間とのつながり',
          family: 'ファミリープランへの参加',
        },
        keptTitle: '残るもの',
        keptHealthApp: '{healthApp}のデータすべて。削除するのは、このアプリに取り込んだ分だけです。',
        keptPaidPlan: 'ご利用中の有料プラン（ストアで解約するまで）',
        // Link text: 「データを書き出して」 (as `deleteHealth.exportLine`, inventory 593).
        exportLine: '控えを残したい場合は、先にデータを書き出してください。',
        undoLine: 'この操作は取り消せません。',
        continue: '次へ',
        cancel: 'キャンセル',
        confirmTitle: 'アカウントを今すぐ削除しますか？',
        confirmBody: 'このスマートフォンから、すべてのデータがすぐに削除されます。この操作は取り消せません。',
        confirmBodySignedIn:
          'データは、このスマートフォンと当社のサーバーからすぐに削除され、バックアップからも30日以内に削除されます。この操作は取り消せません。',
        confirm: 'アカウントを削除する',
        keep: 'アカウントを残す',
        working: 'アカウントを削除しています…',
        offlineTitle: 'インターネットに接続されていません',
        offlineBody: 'アカウントを削除するには、インターネットに接続して、もう一度お試しください。何も変更されていません。',
        failedTitle: 'アカウントは削除されませんでした',
        failedBody: '何らかの理由で完了できなかったため、何も変更されていません。もう一度お試しください。',
        unknownTitle: 'アカウントが削除されたかどうか確認できませんでした',
        unknownBody:
          '当社のサーバーから応答がなかったため、アカウントはすでに削除されている可能性があります。インターネット接続を確認してから、「もう一度試す」をタップして完了してください。',
        wipeFailedTitle: 'アカウントを削除しました',
        // RF-145 (Seima, 23 Dec 2026; batch 21 row 17). Meaning checked by Dr. Fatima, 23 Dec 2026. NEEDS NATIVE REVIEW,
        // LEGAL until counsel. "Tries again", never "finishes".
        wipeFailedBody:
          '一部の情報が、まだこのスマートフォンに残っています。削除を完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度削除を試みます。アプリそのものをスマートフォンから削除した場合も、この情報は削除されます。',
        // RF-183: the same without its last sentence, while a health deletion may still have to be sent from this phone.
        // Change both together.
        wipeFailedBodyServerPending:
          '一部の情報が、まだこのスマートフォンに残っています。削除を完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度削除を試みます。',
        doneTitle: 'アカウントを削除しました',
        doneBody: '{app}がこのスマートフォンに保存していたデータは、すべて削除されました。',
        doneBodySignedIn: 'データは、このスマートフォンと当社のサーバーから削除されました。バックアップは30日以内に削除されます。',
        donePlanLine: '{store}で購入した有料プランは、まだ有効です。お支払いを止めるには、{store}で解約してください。',
        done: '完了',
        deletedNotice: 'アカウントを削除しました。',
        // Round 22 receipt states (Halimat #148, other-screens 3; hosted builds only). EN signed off by Dr. Fatima, 3 Dec
        // (receipt-registration-check section 6). Seima's drafts from batch 6 section 9 (inventory 675-683), awaiting
        // Dr. Fatima's AZ/JA check and native review (batch 7). 「削除を完了する」 is the same "finish" in `keptToast` and
        // `signInAgainBody`; `keptToast` is a plain statement, not an apology. {supportEmail} comes from `support.email`
        // config. 「お知らせ」 = reminders, as `deleted.profile`. `keepAccount` = step 2's `keep`.
        keepAccount: 'アカウントを残す',
        keptToast: 'アカウントの削除を完了するよう、今後はお知らせしません。',
        signInAgainBody: 'アカウントの削除を完了するには、もう一度ログインしてください。',
        signIn: 'ログインする',
        capBody:
          'アプリからは削除を完了できません。何も変更されていません。{supportEmail}までメールでご連絡いただければ、こちらでアカウントを削除します。',
        capBodyWeb:
          'アプリからは削除を完了できません。何も変更されていません。アカウントは当社のウェブサイトで削除できます。{supportEmail}までメールでご連絡いただくこともできます。',
        emailUs: 'メールで連絡する',
        emailSubject: 'アプリ「{app}」のアカウント削除依頼',
        openWebDelete: 'アカウント削除のページを開く',
        retry: 'もう一度試す',
        notNow: 'あとで',
      },
    },
  },
  // NEEDS NATIVE (LEGAL) REVIEW. Sign-out and the account mismatch screen (architecture 5.3.3). Seima's JA of
  // Halimat's final English (other-screens, 4 Dec 2026; Dr. Fatima signed off the English 4 Dec; her JA check
  // pending). Inventory rows 684-699. 「ログイン」「ログアウト」 as `onboarding.signIn`; "our servers" 「当社のサーバー」 and
  // "welcome screen" 「最初の画面」 as `deleteAccount`. "Removes" (comes back) = 「取り除く」; "deletes" (gone) = 「削除」.
  // No plural forms in JA: one `other` branch; 「その変更」 covers one and many.
  account: {
    signOutRow: 'ログアウト',
    // RF-29, sign-in outside onboarding (Seima, 12 Dec 2026; batch 10 rows 1-3). JA of Halimat's English in
    // other-screens section 7 (#271, Dr. Fatima approved). `signIn.body` follows the CHANGED English there ("…to your
    // account, so you can also use it on another phone"), the same line en.ts now has (this PR).
    // Row = `signOutRow`'s form and the screen title `onboarding.signIn.title`. 「アカウントに保存」 as `signOut.checking`,
    // not 「バックアップ」 (that is our 30-day backups in `deleteAccount`). `unavailable` opens as
    // `onboarding.signIn.unavailable`. Dr. Fatima checked 13 Dec: approved, JA row 2 changed. `body` is her text, in the
    // purpose form like EN and AZ: the old 「ログインすると、…保存され」 promised a result that isn't true with the
    // health-data consent off (RF-89 `unsynced.heldLine`). Native review still to come (batch 10).
    signInRow: 'ログイン',
    signIn: {
      body: '情報をアカウントに保存して、別のスマートフォンでも使えるようにするには、ログインしてください。',
      unavailable: 'ログインはまだご利用いただけません。情報は、このスマートフォンにそのまま残ります。',
    },
    signOut: {
      title: 'このスマートフォンでログアウトしますか？',
      body: 'アカウントの情報はすべて当社のサーバーに残り、もう一度ログインすると、このスマートフォンに戻ります。このスマートフォンからは情報が取り除かれ、アプリは最初の画面からはじまります。',
      // Seima, 26 Dec 2026, step1-strings.md row 89. NEEDS NATIVE REVIEW (batch 27).
      settingsLine:
        'アプリのロック、言語と単位の選択、「困ったときは」で選んだ国、お知らせの設定は、このスマートフォンにだけ保存されています。そのため、ログインしたあと、もう一度設定することになります。それまで、このスマートフォンではお知らせが止まります。',
      // RF-210, NEEDS NATIVE REVIEW: step1-strings.md rows 96 to 103 (Seima); meaning checked by Dr. Fatima, 26 Dec 2026.
      onlyHere: {
        heading: 'このスマートフォンにだけ保存されているもの',
        intro: '今ログアウトすると、次のものは削除され、元に戻りません：',
        unfinishedReview: '途中になっている週のふりかえりの回答',
        sleepTimes: '確認済みの、寝た時間と起きた時間',
        logDetails: '食事や飲み物の記録の、一部の詳しい内容（アルコールの量など）',
        setupAnswers: 'はじめの設定での一部の回答：何のために健康でいたいか（ご自身で書いた内容も含みます）と、たばこを吸う場合は1日の本数',
        export: '控えを残したい場合は、先にデータを書き出してください。',
      },
      // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW. 「あれば」 (if there is any): true also when nothing is.
      buddiesLine:
        '共有している内容があれば、仲間は引き続きそれを見ることができます。止めるには、先に「家族」タブで共有をオフにしてください。',
      healthAppLine: '{healthApp}のデータは何も変わりません。',
      confirm: 'ログアウト',
      cancel: 'キャンセル',
      checking: '最新の変更をアカウントに保存しています…',
      working: 'ログアウトして、このスマートフォンから情報を取り除いています…',
      failed: 'ログアウトを完了できませんでした。このスマートフォンからは何も削除されていません。もう一度お試しください。',
      retry: 'もう一度試す',
      // RF-145 (Seima, 23 Dec 2026; batch 21 row 18). Meaning checked by Dr. Fatima, 23 Dec 2026. NEEDS NATIVE REVIEW,
      // LEGAL until counsel. "Tries again", never "finishes".
      wipeFailed:
        'ログアウトを完了できませんでした。一部の情報が、まだこのスマートフォンに残っています。完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度ログアウトを試みます。アプリそのものをスマートフォンから削除した場合も、この情報はスマートフォンから取り除かれます。',
      // RF-183: the same without its last sentence, while a health deletion may still have to be sent from this phone.
      // Change both together.
      wipeFailedServerPending:
        'ログアウトを完了できませんでした。一部の情報が、まだこのスマートフォンに残っています。完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度ログアウトを試みます。',
      doneNotice: 'ログアウトしました。',
    },
    unsynced: {
      title: 'アカウントにまだ保存されていない変更があります',
      body: '{count, plural, other {#件の変更}}が、まだアカウントに届いていません。インターネット接続を確認してから、「もう一度試す」をタップしてください。今ログアウトすると、その変更はこのスマートフォンから削除されます。この操作は取り消せません。',
      stuckTitle: 'アカウントに届かない変更があります',
      stuckLine:
        '{count, plural, other {#件の変更}}を、アカウントに保存できませんでした。もう一度試しても解決しませんが、アプリを更新すると解決することがあります。今ログアウトすると、その変更はこのスマートフォンから削除されます。この操作は取り消せません。',
      heldLine:
        '一部の情報は、このスマートフォンにだけ保存されています。マイページの「スコアに使う健康情報」がオフになっているためです。今ログアウトすると、その情報はこのスマートフォンから削除されます。この操作は取り消せません。',
      // F10 (Seima, 22 Dec 2026; batch 17). NEEDS NATIVE REVIEW.
      buddyLine: '{name}さんには、共有した内容がまだ見える可能性があります。今ログアウトすると、この変更は行われません。',
      buddiesLine: '仲間には、共有した内容がまだ見える可能性があります。今ログアウトすると、この変更は行われません。',
      retry: 'もう一度試す',
      confirm: 'それでもログアウトする',
      cancel: 'キャンセル',
    },
    // Sign-out with a health delete not yet on the server (F15 E2; Seima, 12 Dec 2026; batch 10 rows 4-5). JA of
    // Dr. Fatima's English (#261), confirmed by Halimat (other-screens section 7). Button names match the buttons word
    // for word: 「もう一度試す」 (`unsynced.retry`), 「健康情報を削除する」 (`deleteHealth.row`, G102; kept on one line).
    // 「コピー」 = the server's copy (not 「控え」, the person's own export); 「入れ直す」 = reinstall. Second sentence =
    // `unsynced.body`. Scrolls at 200%.
    // HEALTH-ADJACENT (deletion, LEGAL until counsel). Dr. Fatima checked 13 Dec: approved, JA row 2 changed (rows
    // 4-5 approved as written). Still needs native and legal review.
    erasePending: {
      title: '健康情報が、まだアカウントに残っています',
      body:
        'このスマートフォンで健康情報を削除しましたが、その削除がまだ当社のサーバーに届いていないため、サーバーにはコピーが残っています。インターネット接続を確認してから、「もう一度試す」をタップしてください。今ログアウトすると、このスマートフォンで同じアカウントにもう一度ログインするまで、コピーは当社のサーバーに残ります。そのときは、スマートフォンに何も戻らないうちに、コピーが削除されます。ほかのスマートフォンでログインした場合や、アプリを入れ直してからログインした場合は、そこにコピーが戻ることがあります。コピーを削除するには、もう一度「健康情報を削除する」を使ってください。',
    },
    mismatch: {
      title: 'このスマートフォンに、別のアカウントの情報があります',
      body: 'このスマートフォンにある情報は、今ログインしたアカウントではなく、以前ここで使われていたアカウントのものです。2つのアカウントの間で、情報は何も移動していません。以前のアカウントでログインするか、このスマートフォンの情報を削除して続けることができます。',
      // Impersonal, never "you" (Dr. Fatima condition 4). App's one term ログイン, no quoted button labels
      // (our buttons say 「Appleで続ける」; Fatima AZ/JA check 4 Dec).
      methodHint:
        '{method, select, apple {以前のアカウントでは、Appleでのログインが使われていました。} google {以前のアカウントでは、Googleでのログインが使われていました。} other {以前のアカウントでは、メールアドレスでのログインが使われていました。}}',
      signInEarlier: '以前のアカウントでログイン',
      deleteData: 'このスマートフォンの情報を削除する',
      deleteTitle: 'このスマートフォンの情報を削除しますか？',
      deleteBody:
        'この操作で、{app}がこのスマートフォンに保存したデータがすべて削除されます。以前のアカウントにすでにあるものは、当社のサーバーにそのまま残ります。そのあとは、今ログインしたアカウントで続けられ、そのアカウントの情報がこのスマートフォンに届きます。',
      deleteConfirm: '削除して続ける',
      checking: 'このスマートフォンの情報を確認しています…',
      unsyncedTitle: '以前のアカウントにまだ届いていない変更があります',
      unsyncedBody:
        'このスマートフォンにある{count, plural, other {#件の変更}}が、まだ以前のアカウントに届いていません。残したい場合は、以前のアカウントでログインしてください。今削除すると、その変更はこのスマートフォンから削除されます。この操作は取り消せません。',
      stuckTitle: '以前のアカウントに届かない変更があります',
      stuckLine:
        'このスマートフォンにある{count, plural, other {#件の変更}}を、以前のアカウントに保存できませんでした。以前のアカウントでログインして、アプリを更新すると、解決することがあります。今削除すると、その変更はこのスマートフォンから削除されます。この操作は取り消せません。',
      deleteUnsyncedConfirm: 'それでも削除する',
      working: 'このスマートフォンの情報を削除しています…',
      failed: 'このスマートフォンの情報は削除されておらず、何も変更されていません。もう一度お試しください。',
      // RF-145 (Seima, 23 Dec 2026; batch 21 row 19). Meaning checked by Dr. Fatima, 23 Dec 2026. NEEDS NATIVE REVIEW,
      // LEGAL until counsel. "Tries again", never "finishes".
      wipeFailed:
        '以前のアカウントの情報の一部が、まだこのスマートフォンに残っています。削除を完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度削除を試みます。アプリそのものをスマートフォンから削除した場合も、この情報は削除されます。',
      // RF-183: the same without its last sentence, while a health deletion may still have to be sent from this phone.
      // Change both together.
      wipeFailedServerPending:
        '以前のアカウントの情報の一部が、まだこのスマートフォンに残っています。削除を完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度削除を試みます。',
      doneNotice: '以前のアカウントの情報を、このスマートフォンから削除しました。',
      // RF-126, nobody signed in (Seima, 22 Dec 2026; batch 16 rows 1-3). NEEDS NATIVE REVIEW; row 3 LEGAL until
      // counsel. Impersonal 「別のアカウントでのログイン」 (as `methodHint`): the reader may not be the one who signed in.
      // Row 3 = `deleteBody` and the last sentence of `deleteAccount.intro`.
      titleSignedOut: 'このスマートフォンの情報を見るには、ログインしてください',
      bodySignedOut:
        'この情報は、以前のアカウントのものです。別のアカウントでのログインより前に、ここで使われていたアカウントです。情報を見るには、以前のアカウントでログインしてください。このスマートフォンから情報を削除することもできます。',
      deleteBodySignedOut:
        'この操作で、{app}がこのスマートフォンに保存したデータがすべて削除されます。以前のアカウントにすでにあるものは、当社のサーバーにそのまま残ります。そのあと、アプリは最初の画面からはじまります。',
    },
    // RF-126 (Seima, 22 Dec 2026; batch 16 rows 4-5). NEEDS NATIVE REVIEW. Doesn't say whose information it is (a
    // stranger may hold the phone); no 「消えてしまう」 or 「失われる」 (W3). Second sentence of `body` =
    // the first of `onboarding.storageError.body`. Its last two sentences also end `storageError`, `needsUpdate` and
    // `phoneFull` (there 「このアプリは」): change them together.
    unreadable: {
      title: '今はアプリ「{app}」を開けません',
      body: 'このスマートフォンに保存されている内容を、アプリが読み込めませんでした。もう一度試すか、アプリを閉じてから開き直してください。アプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。',
    },
    // RF-191. DRAFTS (Sulaman, 25 Dec 2026) for Seima. NEEDS NATIVE REVIEW; LEGAL until counsel.
    keyMissing: {
      title: 'このスマートフォンに保存されている内容を開けません',
      body: 'この内容はロックされていて、ロックを外す鍵をアプリが見つけられません。新しいスマートフォンに移行したあとや、バックアップから復元したあとに、起こることがあります。以前のスマートフォンがまだお手元にある場合は、先にそちらを確認してください。ここでアプリを使うには、最初からはじめる必要があります。',
      startOver: '最初からはじめる',
      confirmTitle: 'ここに保存されている内容を削除して、最初からはじめますか？',
      confirmBody: 'この操作で、アプリがこのスマートフォンに保存したデータがすべて削除されます。この操作は取り消せません。',
      // The build where people can sign in. A blank line starts a new paragraph. The last one: MOB-006 (Seima, 31 Dec 2026;
      // batch 38 row 2).
      confirmBodyWithAccounts: 'この操作で、アプリがこのスマートフォンに保存したデータがすべて削除されます。\n\nアカウントをお持ちの場合、すでにアカウントにあるものは当社のサーバーに残り、ログインすれば取り戻せます。アカウントに保存されていないものは、すべて失われます。この操作は取り消せません。\n\n最近、健康情報の削除を依頼した場合は、ログインしたあとに、健康情報が残っていないか確認してください。まだ残っている場合は、もう一度削除してください。\n\n最近、アカウントの削除を依頼した場合、削除が完了したかどうかを、アプリがあとからお知らせすることはできません。念のため、新しく何かを追加する前に、以前と同じ方法でログインして、もう一度アカウントを削除してください。すでに削除されていた場合は、ログインすると、新しい空のアカウントが作られます。そのアカウントも削除できます。',
      confirm: '削除して最初からはじめる',
      wipeFailed: 'このスマートフォンに保存された情報の一部が、まだ残っています。削除を完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度削除を試みます。',
    },
    // MOB-006 (Seima, 31 Dec 2026; batch 38 row 1). NEEDS NATIVE REVIEW; LEGAL until counsel.
    damaged: {
      body: 'この内容を、アプリが読み込めません。もう一度試すこともできますが、解決する可能性は低いです。ここでアプリを使うには、最初からはじめる必要があります。最初からはじめると、アプリがこのスマートフォンに保存したデータは削除されます。削除する前に、もう一度おたずねします。',
    },
    // MOB-006 (Seima, 31 Dec 2026; batch 38 rows 3-6). NEEDS NATIVE REVIEW.
    needsUpdate: {
      title: 'このバージョンの{app}では、ここに保存されている内容を開けません',
      body: 'アプリの更新があるか確認してください。更新がある場合は、更新してから、アプリを開き直してください。ない場合は、しばらくしてからもう一度お試しください。アプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。',
    },
    phoneFull: {
      title: 'このスマートフォンの空き容量が足りません',
      body: '{app}を開くには、空き容量が少し必要です。古い動画など、不要になったものを削除してから、「もう一度試す」をタップしてください。このアプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。',
    },
  },
  // F7 part 1: Seima's batch 13 drafts (14 Dec 2026) of Dr. Fatima's signed English (health-numbers ruling 8 and 11).
  // NEEDS NATIVE REVIEW, every line. Dr. Fatima checked the HW lines on 14 Dec (#331); the confirm sheet and safety
  // lines stay marked unchecked until the physician signs the English (back-translations in
  // docs/localisation/native-review-batch-13.md). No 「正常」「高い」「低い」「目標」 (G60), no 最高/最低血圧 and no
  // 悪玉/善玉 (both judge the number). 「上の血圧」「下の血圧」 for the two numbers; 「数値」 = a reading (G13 note).
  // "HbA1c", "LDL", "non-HDL" in Latin letters, as Japanese reports print them (design 9).
  healthNumbers: {
    // Batch 13 row 1. Not 「{step}/{count}」: a screen reader says 「1/2」 as a fraction (2分の1). The same words as
    // `onboarding` `progressA11yLabel` (Hirao's #331 nit).
    step: '全{count}ステップ中{step}ステップ目',
    entry: {
      bp: {
        title: '血圧',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 3. Back-translation: "Upper blood pressure (systolic)".
        top: '上の血圧（収縮期）',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 4. Back-translation: "Lower blood pressure (diastolic)".
        bottom: '下の血圧（拡張期）',
      },
      sugar: {
        title: '血糖値',
        which: 'どの検査ですか？',
        hba1c: 'HbA1c',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 7. Back-translation: "Fasting blood glucose".
        fasting: '空腹時血糖値',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 8. Back-translation: "What is used here is only the number from HbA1c
        // or a fasting test. Numbers measured after eating aren't used."
        helper: 'ここで使うのは、HbA1cか空腹時の検査の数値だけです。食後に測った数値は使いません。',
      },
      chol: {
        title: 'コレステロール',
        which: 'どの数値ですか？',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 11. Back-translation: "LDL cholesterol".
        ldl: 'LDLコレステロール',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 12. Back-translation: "Non-HDL cholesterol".
        nonHdl: 'non-HDLコレステロール',
        // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 13. Back-translation: "Use the LDL or non-HDL number on the lab report
        // sheet. Total cholesterol and HDL cholesterol aren't used."
        helper: '検査結果の用紙にある、LDLかnon-HDLの数値を使ってください。総コレステロールとHDLコレステロールは使いません。',
      },
      unit: '単位',
      date: '測定日',
      save: '数値を保存',
      saved: '数値を保存しました。',
    },
    check: {
      // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 18. Back-translation: "This doesn't seem to be a {number} measurement.
      // Please check the number and the unit."
      blocked: '{number}の測定値ではないようです。数値と単位を確認してください。',
      // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 19. Back-translation: "This seems to be a number entered in {unit}."
      unit: '{unit}で入力された数値のようです。',
      unitButton: '{unit}に変更',
      // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 21. Back-translation: "The upper blood pressure should be a bigger number
      // than the lower blood pressure. Please check both."
      bpOrder: '上の血圧は、下の血圧より大きい数値になるはずです。両方を確認してください。',
      futureDate: '未来の日付は選べません。',
      // HW-UNCHECKED (F7): DRAFT, batch 13 rows 23-26, confirm sheet; waits for the physician (ruling 11, open item 1).
      // Back-translations: "Please check this reading" · "The number you entered is {value} {unit}. Is it right?" ·
      // "Yes, save" · "Change".
      confirmTitle: 'この数値を確認してください',
      // HW-UNCHECKED (F7): batch 13 rows 23-26; waits for the physician.
      confirmBody: '入力した数値は{value} {unit}です。合っていますか？',
      // HW-UNCHECKED (F7): batch 13 rows 23-26; waits for the physician.
      confirmYes: 'はい、保存する',
      // HW-UNCHECKED (F7): batch 13 rows 23-26; waits for the physician.
      confirmChange: '変更する',
    },
    // HW-UNCHECKED (F7): DRAFT, batch 13 rows 27-30, safety lines; wait for the physician (ruling 11, open item 1).
    // Back-translations: "If you feel unwell now, please call {emergencyNumber}." · "Call {emergencyNumber}" · "If you
    // have just measured it, rest quietly for 5 minutes, then please measure once more." · "If anything about this
    // reading concerns you, try talking to a doctor." (G61). Call line and button follow `help.emergency.*`.
    safety: {
      urgent: '今、具合が悪いと感じる場合は、{emergencyNumber}に電話してください。',
      callButton: '{emergencyNumber}に電話する',
      remeasure: 'たった今測った場合は、5分間安静にしてから、もう一度測ってください。',
      doctor: 'この数値について気になることがあれば、医師に相談してみてください。',
    },
    needField: {
      // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 rows 31-32. Back-translations: "To continue, please enter the upper blood
      // pressure." · "To continue, please enter the lower blood pressure."
      top: '続けるには、上の血圧を入力してください。',
      bottom: '続けるには、下の血圧を入力してください。',
      value: '続けるには、数値を入力してください。',
      type: '続けるには、検査の種類を選んでください。',
      unit: '続けるには、単位を選んでください。',
      date: '続けるには、日付を選んでください。',
    },
    // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 37. Back-translation: "To save, please choose an answer."
    needAnswer: '保存するには、回答を選んでください。',
    nextField: '次の項目',
    when: {
      value: '{when}・変更',
      otherDay: '別の日',
      // The calendar (2d). The three A11y texts are read aloud only.
      year: '年',
      month: '月',
      previousMonthA11y: '前の月',
      nextMonthA11y: '次の月',
      chooseMonthA11y: '{month}。年と月を選ぶ',
    },
    // Read aloud only (batch 13 rows 40-44). mmHg is read 「水銀柱ミリメートル」, as in JIS; the reviewer may prefer
    // the clinic reading 「ミリエイチジー」.
    unitA11y: {
      percent: 'パーセント',
      mmolPerMol: 'ミリモル毎モル',
      mmolPerL: 'ミリモル毎リットル',
      mgPerDl: 'ミリグラム毎デシリットル',
      mmHg: '水銀柱ミリメートル',
    },
    // The same words as `focusDetail.saveError`, which has the same English.
    saveError: '保存できませんでした。もう一度お試しください。',
    discard: {
      title: 'この数値を保存せずに閉じますか？',
      keep: '編集を続ける',
      confirm: '保存しない',
    },
    // Past readings, change and delete (2c), from batch 13, section 6. `list.helper` is new: Dr. Fatima approved its
    // meaning, 27 Dec 2026. NEEDS NATIVE REVIEW (batch 29).
    list: {
      fromLab: '検査結果の用紙から',
      helper: 'それぞれのいちばん新しい数値は、過去12か月以内のもので、医師から言われた範囲内だとご自身で回答している場合に、スコアに使われます。保存した数値は、すべてここに残ります。',
      // Blood pressure from the health app (2b). Meaning approved by Dr. Fatima, 27 Dec 2026. NEEDS NATIVE REVIEW (batch 30).
      helperHealthApp: 'それぞれの数値について、スコアに使われることがあるのは、質問に回答した記録のうち、いちばん新しいものだけです。過去12か月以内の記録で、医師から言われた範囲内だと回答している場合に使われます。回答した記録は、ここに残ります。別の健康管理アプリから取り込んだ記録に回答していない場合は、より新しい記録に置き換わります。',
      fromHealthApp: '別の健康管理アプリから',
      notAnswered: 'まだ回答がないため、スコアには使われていません。',
      numbersElsewhere: '数値はこのスマートフォンにはありません。データを読み込んだスマートフォンにだけ保存されています。',
      showOlder: '以前の数値を表示',
      loadError: '数値を読み込めませんでした。もう一度お試しください。',
    },
    // The page of a blood pressure from the health app (7.1). Beside every number, the same words.
    // Meaning approved by Dr. Fatima, 27 Dec 2026. NEEDS NATIVE REVIEW (batch 30).
    imported: {
      notChecked: 'このアプリがこの数値をチェックしたり、数値について警告したりすることはありません。',
    },
    // Meaning approved by Dr. Fatima, 27 Dec 2026. NEEDS NATIVE REVIEW (batch 30).
    sugar: {
      leaveOut: '血糖値をスコアに使わない',
      leaveOutHelper: 'スコアは、血糖値を除いて計算されます。',
      leftOut: 'スコアに使わない設定です',
      addBack: 'またスコアに使う',
    },
    a11y: {
      bp: '上が{top}、下が{bottom}',
    },
    edit: {
      title: '数値を変更',
      delete: 'この数値を削除する',
      discardTitle: '変更を保存せずに閉じますか？',
      gone: 'この数値は削除されました。',
    },
    delete: {
      title: 'この数値を削除しますか？',
      body: 'お使いのすべてのスマートフォンから削除されます。スコアが変わることがあります。',
      // Meaning approved by Dr. Fatima, 31 Dec 2026. NEEDS NATIVE REVIEW (batch 30).
      bodyHealthApp: 'お使いのすべてのスマートフォンで、このアプリから削除されます。取り込み元の健康管理アプリからは削除されません。通常、削除した数値がこのアプリに戻ることはありません。戻った場合は、もう一度削除できます。スコアが変わることがあります。',
      keep: '残す',
      confirm: '削除する',
    },
    deletedToast: '数値を削除しました。',
  },
  settings: {
    // The row in Me and the page title. NEEDS NATIVE REVIEW.
    connectedData: '連携中のデータ',
    // NEEDS NATIVE REVIEW (batch 27, step 1).
    units: {
      weight: '体重',
      length: '身長と腹囲',
      ftIn: 'フィートとインチ',
      ft: 'フィート',
      feetInches: '{feet}フィート{inches}インチ',
      kgA11y: 'キログラム',
      lbA11y: 'ポンド',
      cmA11y: 'センチメートル',
      ftA11y: 'フィート',
      ftInA11y: 'フィートとインチ',
      inA11y: 'インチ',
    },
    // Language (step 1, 1c). Seima, 26 Dec 2026, step1-strings.md rows 34 and 36. NEEDS NATIVE REVIEW (batch 27).
    language: {
      heading: '言語',
      buttonA11y: '言語：{language}',
      title: '言語と単位',
      summary: '{language}・{weightUnit}・{lengthUnit}',
    },
    // Me → Extras, and the card of a past week. Meaning checked by Dr. Fatima, 2 Jan 2027, for team builds. NEEDS NATIVE REVIEW (batch 53).
    extras: {
      title: 'ちょっといい習慣',
      everyDay: 'ちょっといい習慣を毎日表示',
      helper: 'オフのときは、日曜日に表示されます。',
    },
    notifications: {
      // Seima's batch 1 row 158 (NEEDS NATIVE REVIEW; recheck against the signed English, F7 test plan NH-09).
      showDetails: '通知に詳細を表示する',
      // HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW. Batch 13 row 49 (EN signed 12 Dec 2026, notifications.md item 6). 「控えめ」: native question 7.
      // Back-translation: "Whichever setting, notifications stay low-key in content. Things about your health aren't
      // shown on the lock screen."
      detailsHelper: 'どちらの設定でも、通知の内容は控えめなままです。健康に関することは、ロック画面に表示されません。',
      // Me → Notifications (step 1, 1d). Seima, 26 Dec 2026, step1-strings.md rows 16-33; `review.timeHelper` batch 8 row 4; the
      // paths batch 2 rows 294 and 295. NEEDS NATIVE REVIEW (batch 27).
      title: '通知',
      summaryCheckIn: 'チェック：{time}',
      summaryReview: 'ふりかえり：{day}',
      summarySeparator: '・',
      summaryOff: 'お知らせはオフです',
      time: '時間',
      quietHours: '{from}から{to}までは、お知らせが届きません。ただし、チェックの時間をこの間に設定した場合は届きます。',
      askBody: 'このスマートフォンにお知らせを表示するには、許可が必要です。',
      turnOn: 'オンにする',
      blockedTitle: 'スマートフォンの設定で、お知らせがオフになっています',
      iosPath: '設定 → アプリ → {appIcon} → 通知',
      androidPath: '設定 → アプリ → {appIcon} → 通知',
      // Read in place of each arrow in the paths. Seima, 26 Dec 2026. NEEDS NATIVE REVIEW (batch 27).
      pathArrowA11y: '、次に、',
      checkIn: {
        heading: '今日のチェック',
        switch: 'チェックのお知らせ',
        timeA11y: 'チェックの時間、{time}',
      },
      review: {
        heading: '週のふりかえり',
        day: 'ふりかえりの曜日',
        switch: '週のふりかえりのお知らせ',
        timeA11y: 'ふりかえりの時間、{time}',
        nextOn: '次のふりかえりは{date}です。',
        scoreOff: 'スコアがオフの間は、週のふりかえりもオフになります。',
        scorePaused: 'スコアが一時停止している間は、週のふりかえりも一時停止します。',
        timeHelper: '{from}から{to}までのお好きな時間',
      },
    },
    // Help and contact (step 1, 1f). Seima, 26 Dec 2026, step1-strings.md 11. NEEDS NATIVE REVIEW (batch 28).
    help: {
      title: 'ヘルプとお問い合わせ',
      beforeEmail: 'メールでご連絡いただく場合は、健康に関する詳しい内容は、できるだけ書かないようお願いします。医療に関するアドバイスはできません。また、その日のうちにメールを読めないことがあります。今すぐ助けが必要な場合は、「困ったときは」を開いてください。',
      copyAddress: 'アドレスをコピー',
      addressCopied: 'アドレスをコピーしました',
      noEmailApp: 'メールアプリを開けませんでした。アドレスはコピーできます。',
      privacyPolicy: 'プライバシーポリシー',
      terms: '利用規約',
      appVersion: 'アプリのバージョン：{version}',
    },
  },
  // Me → Connected data. Seima, 27 Dec 2026, step2-connected-data-strings.md 1. Meaning checked by Dr. Fatima the same day.
  // NEEDS NATIVE REVIEW. Workouts have Apple's word on iPhone and Google's in Health Connect.
  connectedData: {
    latest: '最新のデータ：{date}',
    today: '今日',
    yesterday: '昨日',
    latestA11y: '{item}、最新のデータ：{date}',
    nothingRecent: '過去30日間のデータは見つかりませんでした。',
    nothingYet: 'データはまだ届いていません。',
    found: '{healthApp}にデータが見つかりました。',
    offInHealthConnect: 'ヘルスコネクトでオフ',
    savedStays: 'あるデータをオフにすると、アプリはそのデータを読み込まなくなります。歩数など、アプリが保存しないデータは表示されなくなります。すでに保存されているものは残りますが、最近のスコアは変わることがあります。',
    savedDelete: '保存されているものを削除するには、マイページ →「プライバシーとデータ」→「健康情報を削除する」を開いてください。1種類のデータだけでなく、健康情報がすべて削除されます。ただし、生まれた年、性別、身長など、一部の情報は残ります。何が残るかは、削除する前に画面に表示されます。',
    help: '{app}が読み込めるデータを選ぶ',
    helpStep1: '「ヘルスケア」アプリを開きます。',
    helpStep2: '上にある自分の写真またはイニシャルをタップします。',
    helpStep3: '「アプリ」、「{appIcon}」の順にタップします。',
    helpStep4: 'データの種類ごとに、オンまたはオフにします。',
    item: {
      steps: '歩数',
      sleep: '睡眠',
      workouts: 'ワークアウト',
      workoutsHealthConnect: 'エクササイズ',
      weight: '体重',
      height: '身長',
    },
  },
  // RF-154 (permissions 7.1): Health Connect refused twice, so Android may no longer show its prompt.
  // HW checked by Dr. Fatima 23 Dec 2026. NEEDS NATIVE REVIEW. Back-translations: native-review-batch-20.md.
  permissions: {
    hc: {
      cancelledTwiceTitle: 'ヘルスコネクトでアクセスを許可する',
      cancelledTwiceBody: '歩数と睡眠のデータを取り込むには、ヘルスコネクトを開いて、{appIcon}を許可してください。',
      open: 'ヘルスコネクトを開く',
    },
  },
  // Seima's batch 8 rows 1-3 (applied 6 Dec 2026, RF-46). EN signed by Dr. Fatima, 4 Dec (self-harm-sheet rulings
  // 5.1); she checks the JA before the batch goes out. NEEDS NATIVE REVIEW. Lock screen: neutral, at most 30
  // characters, ends in 「。」. The weekly line avoids 「今週」: the review can come on a Monday.
  notifications: {
    checkIn: { body: '今日のチェックは、いつでも始められます。' },
    weeklyReview: { body: '週のふりかえりの準備ができました。' },
    channel: { reminders: 'お知らせ' },
  },
}
