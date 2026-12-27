import { http } from './client';
import { isServiceError } from '../errors';
import type { HostelPageInput, IHostelPageService } from '../interfaces';
import type { HostelDetails, HostelPage, HostelPhoto, ID, PublicHostel } from '@/types/domain';

const API = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ?? '';
/** Public photo links are paths on the API; preview links are already full URLs. */
const full = (link: string) => (link.startsWith('/') ? API + link : link);
const withPhotoUrls = (h: PublicHostel): PublicHostel => ({ ...h, photos: h.photos.map((p) => ({ ...p, small: full(p.small), large: full(p.large) })) });

export const httpHostelPageService: IHostelPageService = {
  get: (propertyId: ID) => http.get<HostelPage>(`/hostel-pages/${propertyId}`),
  save: (propertyId: ID, input: HostelPageInput) => http.put<HostelPage>(`/hostel-pages/${propertyId}`, input),
  saveDetails: (propertyId: ID, details: HostelDetails) => http.put<HostelPage>(`/hostel-pages/${propertyId}/details`, details),
  addAgreement: (propertyId: ID, file: File) => http.sendFile<HostelPage>(`/hostel-pages/${propertyId}/agreement`, file),
  removeAgreement: (propertyId: ID) => http.del<HostelPage>(`/hostel-pages/${propertyId}/agreement`),
  agreementPdf: (propertyId: ID) => http.blob(`/hostel-pages/${propertyId}/agreement`),
  publicAgreementUrl: (slug: string) => `${API}/public/hostels/${encodeURIComponent(slug)}/agreement.pdf`,
  setReferralReward: (propertyId: ID, amount: number) => http.put<HostelPage>(`/hostel-pages/${propertyId}/referral-reward`, { amount }),
  setPublished: (propertyId: ID, published: boolean) => http.post<HostelPage>(`/hostel-pages/${propertyId}/publish`, { published }),
  preview: async (propertyId: ID) => withPhotoUrls(await http.get<PublicHostel>(`/hostel-pages/${propertyId}/preview`)),
  qrPng: (propertyId: ID) => http.blob(`/hostel-pages/${propertyId}/qr`),
  photos: (propertyId: ID) => http.get<HostelPhoto[]>(`/hostel-pages/${propertyId}/photos`),
  addPhoto: (propertyId: ID, file: File) => http.sendFile<HostelPhoto[]>(`/hostel-pages/${propertyId}/photos`, file),
  setPhotoCaption: (propertyId: ID, photoId: ID, caption: string) => http.patch<HostelPhoto[]>(`/hostel-pages/${propertyId}/photos/${photoId}`, { caption }),
  orderPhotos: (propertyId: ID, ids: ID[]) => http.put<HostelPhoto[]>(`/hostel-pages/${propertyId}/photos/order`, { ids }),
  removePhoto: (propertyId: ID, photoId: ID) => http.del<HostelPhoto[]>(`/hostel-pages/${propertyId}/photos/${photoId}`),
  async publicHostel(slug: string) {
    try {
      return withPhotoUrls(await http.get<PublicHostel>(`/public/hostels/${encodeURIComponent(slug)}`, undefined, false));
    } catch (e) {
      if (isServiceError(e) && e.code === 'NOT_FOUND') return null;
      throw e;
    }
  },
};
