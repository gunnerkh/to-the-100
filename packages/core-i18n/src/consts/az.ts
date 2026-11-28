import type { TranslationResource } from '../types'

// NEEDS NATIVE REVIEW: proposals from Seima, not yet checked by a native Azerbaijani speaker.
export const az: TranslationResource = {
  app: {
    name: 'To-the-100',
  },
  tabs: {
    home: 'Ana səhifə',
    progress: 'İrəliləyiş',
    family: 'Yaxınlar',
    me: 'Profil',
  },
  // NEEDS NATIVE REVIEW: proposed by Sulaman for the developer-only screen; Seima to check.
  debugHealth: {
    title: 'Sağlamlıq məlumatlarının yoxlanışı',
    openLink: 'Sağlamlıq məlumatlarının yoxlanışı (test)',
    intro: 'Yalnız cihaz testləri üçündür. Xülasəni paylaşmasanız, sağlamlıq məlumatları bu telefonda qalır.',
    loading: 'Sağlamlıq məlumatları oxunur…',
    errorTitle: 'Sağlamlıq məlumatlarını oxumaq mümkün olmadı',
    errorBody: 'Yenidən cəhd edin. Təkrarlansa, addımları cihaz test vərəqində qeyd edin.',
    buttons: {
      connect: 'Sağlamlıq məlumatlarını qoşun',
      install: 'Health Connect-i quraşdırın',
      openSettings: 'Ayarları açın',
      retry: 'Yenidən cəhd edin',
      reload: 'Yenidən oxuyun',
      share: 'Xülasəni paylaşın',
    },
    sections: {
      access: 'Giriş',
      steps: 'Addımlar, son {days} gün',
      sleep: 'Yuxu, son {days} gecə',
      sources: 'Məlumat mənbələri',
      details: 'Təfərrüatlar',
    },
    state: {
      granted: 'Qoşulub',
      deniedOrUnknownIos: 'Qoşulmayıb və ya hələ heç nə qeyd olunmayıb',
      deniedOrUnknownAndroid: 'Qoşulmayıb',
      notInstalled: 'Health Connect quraşdırılmayıb',
      unsupported: 'Bu telefonda mövcud deyil',
    },
    hints: {
      settings: 'Girişi telefonun ayarlarında dəyişə bilərsiniz.',
      iosPrivacy: 'iPhone girişin bağlı olub-olmadığını tətbiqlərə bildirmir, buna görə bu, heç nə qeyd olunmadıqda da göstərilir.',
      install: 'Health Connect-i Google Play-dən quraşdırın, sonra bu ekrana qayıdın.',
    },
    access: {
      stepsAllowed: 'Addımlar: icazə verilib',
      stepsNotAllowed: 'Addımlar: icazə verilməyib',
      sleepAllowed: 'Yuxu: icazə verilib',
      sleepNotAllowed: 'Yuxu: icazə verilməyib',
    },
    coverage: {
      daysWithSteps: 'Addım olan günlər: {total} gündən {count} ({percent}%)',
      daysAtLeast: '{threshold} və daha çox addım olan günlər: {total} gündən {count} ({percent}%)',
      nightsWithSleep: 'Yuxu olan gecələr: {total} gecədən {count} ({percent}%)',
    },
    day: {
      steps: '{date}: {steps, plural, other {# addım}}',
      nothing: '{date}: heç nə qeyd olunmayıb',
    },
    night: {
      asleep: '{date}: {hours} saat {minutes} dəq yuxu',
      inBed: '{date}: {hours} saat {minutes} dəq yataqda',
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
      title: 'To-the-100: sağlamlıq məlumatlarının yoxlanışı',
      noDailyValues: 'Günlük dəyərlər daxil edilməyib.',
    },
  },
}
