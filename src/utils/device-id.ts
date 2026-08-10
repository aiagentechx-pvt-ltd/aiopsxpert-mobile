/**
 * Stable per-install device identifier.
 *
 * Generated once on first use and persisted to AsyncStorage, so IAM sees the
 * same device across app launches (it is used for device-bound session records
 * and trusted-device checks). Clearing app data yields a new id — that is the
 * intended behaviour, a fresh install is a new device.
 *
 * Not a hardware identifier: neither platform exposes one to third-party apps,
 * and IAM only needs install-scoped stability.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const DEVICE_ID_KEY = '@mms_device_id';

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    // eslint-disable-next-line no-bitwise
    const r = (Math.random() * 16) | 0,
      // eslint-disable-next-line no-bitwise
      v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function getPersistentDeviceId(): Promise<string> {
  let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = generateUUID();
    await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
}
