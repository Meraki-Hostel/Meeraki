import { useState } from 'react';
import { Alert } from 'react-native';
import { toApiError } from '@/api/errors';
import { downloadAndShare } from '@/api/files';
import { receiptPdfPath } from '@/api/services';

/** Opens a payment's PDF receipt in the share sheet. `opening` is the payment being fetched. */
export function useReceipt() {
  const [opening, setOpening] = useState<string | null>(null);
  async function open(paymentId: string, receiptNo: string) {
    setOpening(paymentId);
    try { await downloadAndShare(receiptPdfPath(paymentId), `${receiptNo}.pdf`); }
    catch (e) { Alert.alert('Receipt', toApiError(e).message); }
    finally { setOpening(null); }
  }
  return { opening, open: (paymentId: string, receiptNo: string) => { void open(paymentId, receiptNo); } };
}
