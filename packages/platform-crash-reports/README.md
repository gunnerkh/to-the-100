# platform-crash-reports

Crash reports without health data (RF-196). The rules are in [architecture 11.2](../../docs/architecture/architecture.md).

- Off until the person says yes in Me, and always off in development builds or without an EU address (`EXPO_PUBLIC_CRASH_REPORT_DSN`).
- `src/crashEvent.ts` holds every field that can be sent. A new field needs Dr. Fatima's ruling and a change to the text people agreed to.
- A new `StorageError` code is not sent until it is added to `reportedStorageCodes`. It must not name a health topic.
- Only this package may import `@sentry/*`. Before moving to a newer version, run the tests here and `apps/mobile/src/crashReports.test.ts`, which use the real one.
