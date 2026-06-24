import { Platform, PermissionsAndroid } from 'react-native';
// Note: In a real production environment, we would use:
// import Geolocation from 'react-native-geolocation-service';
// import BackgroundTimer from 'react-native-background-timer';

export interface GpsCoordinates {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: string;
}

export class GpsService {
  private static watchId: number | null = null;
  private static trackingInterval: any = null;

  /**
   * Request location permissions (Android specific)
   */
  static async requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'ios') {
      // iOS permissions handled in Info.plist and Geolocation.requestAuthorization
      return true;
    }

    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location Permission',
          message: 'MMS needs access to your location for travel tracking and site check-ins.',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (err) {
      console.warn(err);
      return false;
    }
  }

  /**
   * Request location permissions and get current position.
   */
  static async getCurrentLocation(): Promise<GpsCoordinates> {
    console.log('[GpsService] Requesting current location...');
    
    // Mocking the Geolocation.getCurrentPosition call
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          lat: 40.7128 + (Math.random() * 0.001),
          lng: -74.0060 + (Math.random() * 0.001),
          accuracy: 10 + Math.random() * 5,
          timestamp: new Date().toISOString()
        });
      }, 500);
    });
  }

  /**
   * Start background tracking with periodic sync to backend
   */
  static async startBackgroundTracking(tenantId: string, userId: string): Promise<void> {
    if (this.trackingInterval) return;

    const hasPermission = await this.requestPermissions();
    if (!hasPermission) {
      console.error('[GpsService] Location permission denied');
      return;
    }

    console.log('[GpsService] Started background location tracking');

    // Sync every 5 minutes in background
    this.trackingInterval = setInterval(async () => {
      const location = await this.getCurrentLocation();
      await this.syncLocationToBackend(tenantId, userId, location);
    }, 300_000); // 5 mins
  }

  /**
   * Stop background tracking
   */
  static async stopBackgroundTracking(): Promise<void> {
    if (this.trackingInterval) {
      clearInterval(this.trackingInterval);
      this.trackingInterval = null;
    }
    console.log('[GpsService] Stopped background location tracking');
  }

  /**
   * Push location to FieldService API
   */
  private static async syncLocationToBackend(tenantId: string, userId: string, location: GpsCoordinates): Promise<void> {
    try {
      console.log(`[GpsService] Syncing location to backend for user ${userId}:`, location);
      // Actual implementation:
      // await fetch(`${API_URL}/field-service/update-location`, {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json', 'x-tenant-id': tenantId },
      //   body: JSON.stringify({ userId, ...location })
      // });
    } catch (error) {
      console.error('[GpsService] Failed to sync location:', error);
    }
  }
}
