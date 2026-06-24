import { apiFetch } from './work-order';

export interface AssetTransfer {
  id: string;
  assetId: string;
  fromSiteId: string;
  toSiteId: string;
  reason: string;
  status: 'initiated' | 'in_transit' | 'received';
  transferredAt: string;
  receivedAt?: string;
  notes?: string;
}

export class AssetTransferClient {
  public static readonly BASE_PATH = 'assets';
  public static readonly ROUTES = {
    TRANSFERS: ':assetId/transfers',
    RECEIVE: ':assetId/transfers/:transferId/receive',
  } as const;

  static async fetchTransferHistory(assetId: string): Promise<AssetTransfer[]> {
    return apiFetch(`/${AssetTransferClient.BASE_PATH}/${AssetTransferClient.ROUTES.TRANSFERS.replace(':assetId', assetId)}`);
  }

  static async receiveTransfer(assetId: string, transferId: string, notes?: string): Promise<AssetTransfer> {
    return apiFetch(
      `/${AssetTransferClient.BASE_PATH}/${AssetTransferClient.ROUTES.RECEIVE.replace(':assetId', assetId).replace(':transferId', transferId)}`,
      {
        method: 'POST',
        body: JSON.stringify({ receivedNotes: notes }),
      }
    );
  }
}
