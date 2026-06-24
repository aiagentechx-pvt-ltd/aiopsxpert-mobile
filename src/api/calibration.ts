import { apiFetch } from './work-order';

export class CalibrationClient {
  public static readonly BASE_PATH = 'calibration';
  public static readonly ROUTES = {
    RECORDS: 'records',
    SCHEDULES: 'schedules',
  } as const;

  static async recordCalibration(payload: any, idempotencyKey?: string) {
    const headers: any = {};
    if (idempotencyKey) {
      headers['X-Idempotency-Key'] = idempotencyKey;
    }
    return apiFetch(`/${CalibrationClient.BASE_PATH}/${CalibrationClient.ROUTES.RECORDS}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  }

  static async fetchSchedules() {
    return apiFetch(`/${CalibrationClient.BASE_PATH}/${CalibrationClient.ROUTES.SCHEDULES}`);
  }

  static async fetchRecords(params?: { assetId?: string; scheduleId?: string }) {
    const query = params
      ? '?' + new URLSearchParams(params as any).toString()
      : '';
    return apiFetch(`/${CalibrationClient.BASE_PATH}/${CalibrationClient.ROUTES.RECORDS}${query}`);
  }
}
