import { http } from './client';
import { isServiceError } from '../errors';
import type { HostelPageInput, IHostelPageService } from '../interfaces';
import type { HostelPage, ID, PublicHostel } from '@/types/domain';

export const httpHostelPageService: IHostelPageService = {
  get: (propertyId: ID) => http.get<HostelPage>(`/hostel-pages/${propertyId}`),
  save: (propertyId: ID, input: HostelPageInput) => http.put<HostelPage>(`/hostel-pages/${propertyId}`, input),
  setPublished: (propertyId: ID, published: boolean) => http.post<HostelPage>(`/hostel-pages/${propertyId}/publish`, { published }),
  preview: (propertyId: ID) => http.get<PublicHostel>(`/hostel-pages/${propertyId}/preview`),
  qrPng: (propertyId: ID) => http.blob(`/hostel-pages/${propertyId}/qr`),
  async publicHostel(slug: string) {
    try {
      return await http.get<PublicHostel>(`/public/hostels/${encodeURIComponent(slug)}`, undefined, false);
    } catch (e) {
      if (isServiceError(e) && e.code === 'NOT_FOUND') return null;
      throw e;
    }
  },
};
