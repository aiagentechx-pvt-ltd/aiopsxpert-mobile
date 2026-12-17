import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Regression: getCurrentLocation() returned random coordinates near New York
 * instead of reading the device, so every site check-in recorded a fake
 * location. These specs pin the service to the native geolocation module.
 */

const platform = vi.hoisted(() => ({ OS: 'android' as 'android' | 'ios' }));
const permissionRequest = vi.hoisted(() => vi.fn());
const getCurrentPosition = vi.hoisted(() => vi.fn());
const requestAuthorization = vi.hoisted(() => vi.fn());

vi.mock('react-native', () => ({
  Platform: platform,
  PermissionsAndroid: {
    PERMISSIONS: { ACCESS_FINE_LOCATION: 'android.permission.ACCESS_FINE_LOCATION' },
    RESULTS: { GRANTED: 'granted', DENIED: 'denied', NEVER_ASK_AGAIN: 'never_ask_again' },
    request: permissionRequest,
  },
}));

vi.mock('react-native-geolocation-service', () => ({
  default: { getCurrentPosition, requestAuthorization },
}));

import { GpsError, GpsService } from './gps-service';

const devicePosition = {
  coords: { latitude: 23.8103, longitude: 90.4125, accuracy: 8.5 },
  timestamp: Date.UTC(2026, 11, 17, 8, 0, 0),
};

describe('GpsService.getCurrentLocation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    platform.OS = 'android';
    permissionRequest.mockResolvedValue('granted');
    requestAuthorization.mockResolvedValue('granted');
    getCurrentPosition.mockImplementation((ok: (p: unknown) => void) => ok(devicePosition));
  });

  it('returns the coordinates reported by the device', async () => {
    await expect(GpsService.getCurrentLocation()).resolves.toEqual({
      lat: 23.8103,
      lng: 90.4125,
      accuracy: 8.5,
      timestamp: '2026-12-17T08:00:00.000Z',
    });
  });

  it('asks for a fresh, high-accuracy fix with a timeout', async () => {
    await GpsService.getCurrentLocation();

    expect(getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ enableHighAccuracy: true, timeout: expect.any(Number), maximumAge: expect.any(Number) }),
    );
  });

  it('rejects with PERMISSION_DENIED and never reads GPS when Android permission is refused', async () => {
    permissionRequest.mockResolvedValue('denied');

    await expect(GpsService.getCurrentLocation()).rejects.toMatchObject({ code: 'PERMISSION_DENIED' });
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it('asks iOS for when-in-use authorization and rejects when refused', async () => {
    platform.OS = 'ios';
    requestAuthorization.mockResolvedValue('denied');

    await expect(GpsService.getCurrentLocation()).rejects.toBeInstanceOf(GpsError);
    expect(requestAuthorization).toHaveBeenCalledWith('whenInUse');
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it.each([
    [2, 'POSITION_UNAVAILABLE'],
    [3, 'TIMEOUT'],
  ])('maps native error code %i to %s', async (nativeCode, expected) => {
    getCurrentPosition.mockImplementation((_ok: unknown, fail: (e: unknown) => void) =>
      fail({ code: nativeCode, message: 'native failure' }));

    await expect(GpsService.getCurrentLocation()).rejects.toMatchObject({ code: expected });
  });
});
