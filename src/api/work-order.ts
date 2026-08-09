import { getAuthContext } from './auth-context';
import { API_BASE_URL } from '../config';

const defaultApiUrl = API_BASE_URL;

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiFetchOptions extends RequestInit {
  idempotencyKey?: string;
}

export async function apiFetch(path: string, options: ApiFetchOptions = {}, apiUrl = defaultApiUrl) {
  const auth = await getAuthContext();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-tenant-id': auth.tenantId,
    'Authorization': `Bearer ${auth.token}`,
    ...((options.headers as Record<string, string>) || {}),
  };
  if (options.idempotencyKey) {
    headers['X-Idempotency-Key'] = options.idempotencyKey;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { idempotencyKey, ...rest } = options;
  const response = await fetch(`${apiUrl}${path}`, { ...rest, headers });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const message = (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string')
      ? body.message
      : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, body);
  }

  const json = await response.json();
  return json.data ?? json;
}

export class WorkOrderClient {
  public static readonly BASE_PATH = 'work-orders';
  public static readonly ROUTES = {
    LIST: '',
    GET_ONE: ':workOrderId',
    CREATE: '',
    GENERATE_TASKS: ':workOrderId/tasks/generate',
    REVIEW: ':workOrderId/review',
    REOPEN: ':workOrderId/reopen',
  } as const;

  static async listByCreator(userId: string) {
    return apiFetch(`/${this.BASE_PATH}${this.ROUTES.LIST}?createdBy=${userId}`);
  }

  static async listByVendor(vendorId: string) {
    return apiFetch(`/${this.BASE_PATH}${this.ROUTES.LIST}?assignedVendorId=${encodeURIComponent(vendorId)}`);
  }

  static async getWorkOrder(workOrderId: string) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.GET_ONE.replace(':workOrderId', workOrderId)}`);
  }

  static async create(data: any, idempotencyKey?: string) {
    return apiFetch(`/${this.BASE_PATH}${this.ROUTES.CREATE}`, {
      method: 'POST',
      body: JSON.stringify(data),
      idempotencyKey,
    });
  }

  static async generateTasks(workOrderId: string, data: any) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.GENERATE_TASKS.replace(':workOrderId', workOrderId)}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  static async review(workOrderId: string, data: any) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.REVIEW.replace(':workOrderId', workOrderId)}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  static async reopen(workOrderId: string, data: any) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.REOPEN.replace(':workOrderId', workOrderId)}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
}

export class TaskClient {
  public static readonly BASE_PATH = 'tasks';
  public static readonly ROUTES = {
    ASSIGNED: 'assigned/:userId',
    TRANSITION: ':taskId/:action',
    REQUEST_PARTS: ':taskId/request-parts',
    UNABLE_TO_FIX: 'unable-to-fix',
    REASSIGN: ':taskId/reassign',
  } as const;

  static async getAssignedTasks(userId: string) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.ASSIGNED.replace(':userId', userId)}`);
  }

  static async transition(taskId: string, action: 'start' | 'pause' | 'resume' | 'complete' | 'unable-to-fix', data: any, idempotencyKey?: string) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.TRANSITION.replace(':taskId', taskId).replace(':action', action)}`, {
      method: 'POST',
      body: JSON.stringify(data),
      idempotencyKey,
    });
  }

  static async requestParts(taskId: string, data: any, idempotencyKey?: string) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.REQUEST_PARTS.replace(':taskId', taskId)}`, {
      method: 'POST',
      body: JSON.stringify(data),
      idempotencyKey,
    });
  }

  static async getUnableToFix() {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.UNABLE_TO_FIX}`);
  }

  static async reassign(taskId: string, data: any) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.REASSIGN.replace(':taskId', taskId)}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
}

export class AssetClient {
  public static readonly BASE_PATH = 'assets';
  public static readonly ROUTES = {
    QR: 'qr/:qrCode',
  } as const;

  static async getByQr(qrCode: string) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.QR.replace(':qrCode', qrCode)}`);
  }
}

export class TemplateClient {
  public static readonly BASE_PATH = 'masters/templates';
  public static readonly ROUTES = {
    CHECKLISTS: 'checklists',
  } as const;

  static async getChecklists() {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.CHECKLISTS}`);
  }
}

export class ProcedureClient {
  public static readonly BASE_PATH = 'procedures';
  public static readonly ROUTES = {
    GET_ONE: ':procedureId',
  } as const;

  static async getProcedure(procedureId: string) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.GET_ONE.replace(':procedureId', procedureId)}`);
  }
}

export class WorkRequestClient {
  public static readonly BASE_PATH = 'work-requests';
  public static readonly ROUTES = {
    PENDING: '?status=submitted',
    STATUS: ':id/status',
    CONVERT: ':id/convert',
  } as const;

  static async getPending() {
    return apiFetch(`/${this.BASE_PATH}${this.ROUTES.PENDING}`);
  }

  static async acknowledge(id: string, respondedBy: string) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.STATUS.replace(':id', id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'acknowledged', respondedBy }),
    });
  }

  static async reject(id: string, respondedBy: string, rejectedReason: string) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.STATUS.replace(':id', id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'rejected', respondedBy, rejectedReason }),
    });
  }

  static async convertToWO(id: string) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.CONVERT.replace(':id', id)}`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }
}

export class DashboardClient {
  public static readonly BASE_PATH = 'dashboard';
  public static readonly ROUTES = {
    STATS: '',
  } as const;

  static async getStats() {
    return apiFetch(`/${this.BASE_PATH}${this.ROUTES.STATS}`);
  }
}

export class WorkforceClient {
  public static readonly BASE_PATH = 'workforce';
  public static readonly ROUTES = {
    USERS: 'users',
  } as const;

  static async getEligibleWorkers() {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.USERS}`);
  }
}

export class UploadClient {
  public static readonly BASE_PATH = 'uploads';

  static async upload(formData: FormData, idempotencyKey?: string) {
    return apiFetch(`/${this.BASE_PATH}`, {
      method: 'POST',
      body: formData,
      idempotencyKey,
    });
  }
}

export class HealthClient {
  public static readonly BASE_PATH = 'health';

  static async check(signal?: AbortSignal) {
    return apiFetch(`/${this.BASE_PATH}`, {
      method: 'GET',
      signal,
    });
  }
}

export class FieldServiceClient {
  public static readonly BASE_PATH = 'field-service';
  public static readonly ROUTES = {
    CHECK_IN: 'check-in',
    CHECK_IN_WO: 'check-in/:workOrderId',
  } as const;

  static async checkIn(data: any) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.CHECK_IN}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  static async checkInForWorkOrder(workOrderId: string, data: any) {
    return apiFetch(`/${this.BASE_PATH}/${this.ROUTES.CHECK_IN_WO.replace(':workOrderId', workOrderId)}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
}
