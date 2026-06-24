import { AssetCategoryResponse } from '../types/api-contracts';
import { apiFetch } from './work-order';

export class AssetCategoryClient {
  public static readonly BASE_PATH = 'assets';
  public static readonly ROUTES = {
    CATEGORIES: 'categories',
  } as const;

  static async fetchCategories() {
    return apiFetch(`/${AssetCategoryClient.BASE_PATH}/${AssetCategoryClient.ROUTES.CATEGORIES}`);
  }
}
