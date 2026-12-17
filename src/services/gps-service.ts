import { Platform, PermissionsAndroid } from 'react-native';
import Geolocation from 'react-native-geolocation-service';

/**
 * Device location for site check-ins.
 *
 * Reads the real device position through react-native-geolocation-service
 * (fused location provider on Android, CoreLocation on iOS). Check-in records
 * are evidence of arrival on site, so this never substitutes a fabricated
 * position: if permission is refused or no fix arrives, it rejects with a
 * GpsError the screen can explain to the technician.
 */

export interface GpsCoordinates {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: string;
}

export type GpsErrorCode = 'PERMISSION_DENIED' | 'POSITION_UNAVAILABLE' | 'TIMEOUT' | 'UNKNOWN';

const USER_MESSAGES: Record<GpsErrorCode, string> = {
  PERMISSION_DENIED: 'Location permission is off. Allow location access for AIOpsXpert in your phone settings, then try again.',
  POSITION_UNAVAILABLE: 'Your location is not available. Turn on GPS / Location services and try again.',
  TIMEOUT: 'Getting your location took too long. Move to an open area or near a window and try again.',
  UNKNOWN: 'Unable to get your location. Please try again.',
};

export class GpsError extends Error {
  constructor(public readonly code: GpsErrorCode) {
    super(USER_MESSAGES[code]);
    this.name = 'GpsError';
  }
}

/** A fresh, accurate fix: check-ins must reflect where the technician is now. */
const POSITION_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 10_000,
} as const;

// Native error codes shared by the Android and iOS implementations.
const NATIVE_ERROR_CODES: Record<number, GpsErrorCode> = {
  1: 'PERMISSION_DENIED',
  2: 'POSITION_UNAVAILABLE',
  3: 'TIMEOUT',
};

async function hasLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    return (await Geolocation.requestAuthorization('whenInUse')) === 'granted';
  }
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, {
    title: 'Location Permission',
    message: 'AIOpsXpert uses your location to verify site check-ins.',
    buttonNegative: 'Cancel',
    buttonPositive: 'OK',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export class GpsService {
  /** Requests permission if needed, then returns the device's current position. */
  static async getCurrentLocation(): Promise<GpsCoordinates> {
    if (!(await hasLocationPermission())) {
      throw new GpsError('PERMISSION_DENIED');
    }

    return new Promise<GpsCoordinates>((resolve, reject) => {
      Geolocation.getCurrentPosition(
        (position) =>
          resolve({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: new Date(position.timestamp).toISOString(),
          }),
        (error) => reject(new GpsError(NATIVE_ERROR_CODES[error.code] ?? 'UNKNOWN')),
        POSITION_OPTIONS,
      );
    });
  }
}
