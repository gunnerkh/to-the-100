import type { TranslationResource } from '../types'

// NEEDS NATIVE REVIEW: proposals from Seima, not yet checked by a native Japanese speaker.
export const ja: TranslationResource = {
  app: {
    name: 'To-the-100',
  },
  tabs: {
    home: 'ホーム',
    progress: 'あゆみ',
    family: 'つながり',
    me: 'マイページ',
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
      title: 'To-the-100 ヘルスデータの確認',
      noDailyValues: '日ごとの値は含まれていません。',
    },
  },
}
