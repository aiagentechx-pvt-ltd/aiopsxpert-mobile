import { IAM_BASE_URL, MMS_APP_ID } from '../config';

export class AuthenticationsClient {
  public static readonly BASE_PATH = 'authentications';

  public static readonly ROUTES = {
    LOGIN: 'login',
    SEND_OTP: 'sendOtpForLogin',
    VERIFY_OTP: 'otpValidationLogin',
    LOGOUT: 'logout',
    MY_MENUS: 'my-menus',
  } as const;

  private static async post(path: string, body: unknown, token?: string) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    
    const res = await fetch(`${IAM_BASE_URL}/${this.BASE_PATH}/${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    return res.json();
  }

  public static async login(username: string, password: string, deviceId: string, appId: string = MMS_APP_ID) {
    return this.post(this.ROUTES.LOGIN, { username, password, appId, deviceId });
  }

  public static async sendOtp(username: string) {
    return this.post(this.ROUTES.SEND_OTP, { username });
  }

  public static async verifyOtp(userName: string, otp: string, deviceId: string, appId: string = MMS_APP_ID) {
    return this.post(this.ROUTES.VERIFY_OTP, { userName, otp, appId, deviceId });
  }

  public static async getMyMenus(token: string, appId: string = MMS_APP_ID) {
    return this.post(this.ROUTES.MY_MENUS, { appId }, token);
  }
}
