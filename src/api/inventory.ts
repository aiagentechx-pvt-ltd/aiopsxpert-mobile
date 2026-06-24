import { apiFetch } from './work-order';

export class InventoryClient {
  public static readonly BASE_PATH = 'inventory';
  public static readonly ROUTES = {
    PARTS: 'parts',
    INDENTS: 'indents',
  } as const;

  static async fetchParts() {
    return apiFetch(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.PARTS}`);
  }

  static async createPartsIndent(data: any) {
    return apiFetch(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.INDENTS}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  static async fetchIndentsByWorkOrder(workOrderId: string) {
    return apiFetch(`/${InventoryClient.BASE_PATH}/${InventoryClient.ROUTES.INDENTS}?workOrderId=${workOrderId}`);
  }
}
