import { launchCamera, launchImageLibrary, ImagePickerResponse } from 'react-native-image-picker';
import { Alert } from 'react-native';
import { API_BASE_URL } from '../config';

export class CameraService {
  /**
   * Capture a photo using the device camera
   */
  static async capturePhoto(): Promise<ImagePickerResponse | null> {
    try {
      const result = await launchCamera({
        mediaType: 'photo',
        quality: 0.7,
        saveToPhotos: true,
      });

      if (result.didCancel) return null;
      if (result.errorCode) {
        Alert.alert('Camera Error', result.errorMessage || 'Failed to open camera');
        return null;
      }

      return result;
    } catch (error) {
      console.error('[CameraService] capturePhoto error:', error);
      Alert.alert('Error', 'An unexpected error occurred while opening camera');
      return null;
    }
  }

  /**
   * Upload a photo to the backend
   */
  static async uploadPhoto(fileUri: string, type: string, fileName: string, tenantId: string, token: string): Promise<string | null> {
    try {
      const formData = new FormData();
      formData.append('file', {
        uri: fileUri,
        type: type || 'image/jpeg',
        name: fileName || 'photo.jpg',
      } as any);
      formData.append('folder', 'mobile-evidence');

      const { UploadClient } = await import('../api/work-order');
      
      const response = await UploadClient.upload(formData);
      // apiFetch automatically parses JSON and returns data property
      if (response && response.url) {
        return response.url;
      }
      return null;
    } catch (error) {
      console.error('[CameraService] uploadPhoto error:', error);
      return null;
    }
  }
}
