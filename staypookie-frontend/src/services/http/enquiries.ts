import { http } from './client';
import type { EnquirySummary, IEnquiryService, IReferralService } from '../interfaces';
import type { Enquiry, ID, MyReferrals } from '@/types/domain';

export const httpEnquiryService: IEnquiryService = {
  send: async (slug, input) => { await http.post(`/public/hostels/${encodeURIComponent(slug)}/enquiries`, input, false); },
  list: (filters) => http.get<Enquiry[]>('/enquiries', filters),
  summary: (filters) => http.get<EnquirySummary>('/enquiries/summary', filters),
  create: (input) => http.post<Enquiry>('/enquiries', input),
  setStatus: (id, status, studentId) => http.patch<Enquiry>(`/enquiries/${id}`, { status, studentId }),
  residents: (id) => http.get<Array<{ id: ID; name: string; likely: boolean }>>(`/enquiries/${id}/residents`),
  cancelReward: (id) => http.del<Enquiry>(`/enquiries/${id}/reward`),
  remove: (id) => http.del<{ id: ID }>(`/enquiries/${id}`),
};

export const httpReferralService: IReferralService = {
  mine: () => http.get<MyReferrals>('/referrals/me'),
};
