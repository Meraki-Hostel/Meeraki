import { http } from './client';
import type { IReviewService, OwnerReviews } from '../interfaces';
import type { MyReview } from '@/types/domain';

export const httpReviewService: IReviewService = {
  mine: () => http.get<MyReview>('/reviews/me'),
  save: (input) => http.put<MyReview>('/reviews/me', input),
  remove: () => http.del<MyReview>('/reviews/me'),
  forProperty: (propertyId) => http.get<OwnerReviews>(`/reviews/property/${propertyId}`),
  setOn: (propertyId, on) => http.put<OwnerReviews>(`/reviews/property/${propertyId}`, { on }),
  reply: (id, reply) => http.put<OwnerReviews>(`/reviews/${id}/reply`, { reply }),
  report: async (id, input) => { await http.post(`/public/reviews/${encodeURIComponent(id)}/report`, input, false); },
};
