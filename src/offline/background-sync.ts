/**
 * OS-level background sync.
 *
 * STATUS: stub. The Android WorkManager + iOS BGAppRefreshTask wiring
 * requires native module code at `apps/mobile/android/...` and
 * `apps/mobile/ios/...`, neither of which exists in this repository yet
 * (the RN shell hasn't been ejected). Calling `registerBackgroundSync` is
 * therefore a no-op today; the JS-side queue-processing logic still runs
 * whenever the app is foregrounded or NetInfo reports a reconnect.
 *
 * When the native shells are added, this file becomes the JS half of the
 * bridge: it should call into a `NativeModules.BackgroundSyncModule` that
 * the Android WorkManager / iOS BGTaskScheduler entries invoke on schedule.
 *
 * Production wiring documented in docs/runbooks/offline-sync.md.
 */

let registered = false;

export interface BackgroundSyncOptions {
  /** Minimum interval between background invocations (Android: WorkManager periodic; iOS: BGTaskScheduler earliestBeginDate). */
  minIntervalSeconds?: number;
}

export async function registerBackgroundSync(_options: BackgroundSyncOptions = {}): Promise<void> {
  if (registered) {return;}
  registered = true;
  // TODO: when RN shells exist, call `NativeModules.BackgroundSyncModule.register(options)`.
  // For now this is intentionally a no-op so the JS code path is testable
  // and the API surface is stable.
}

export function isBackgroundSyncRegistered(): boolean {
  return registered;
}

/** Test helper — reset registration state between tests. */
export function _resetBackgroundSync(): void {
  registered = false;
}
