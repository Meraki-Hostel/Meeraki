import { http } from './client';
import { tokens } from './tokens';
import { uploadFile } from './files';
import type {
  AccountClosure, ActivityView, AnnouncementInput, AnnouncementView, ChargeView, CollectionSummary, ComplaintUpdate, ComplaintView, EmergencyAlertView,
  EventView, FeedbackInput, FeedbackSummary, FeedbackView, IActivityService, IAnalyticsService, IAnnouncementService, IComplaintService, IDocumentService,
  IEmergencyService, IEventService, IFeedbackService, IInventoryService, ILeaveService, IMaintenanceService,
  INotificationService, IPaymentService, IPayoutService, IPropertyService, IRoomService, ISearchService, ISettingsService, IStaffService, IStudentService, IVisitorService,
  InventoryItemInput, InventoryTxnView, InventoryView, LeaveInput, LeaveView, MaintenanceInput, MaintenanceUpdate, MaintenanceView, ManagerOverview,
  OnlinePaymentResult,
  OwnerOverview, PaymentView, PayoutAccountInput, PlanUsage, PropertyInput, PropertyWithStats, RecordPaymentInput, Refund, RoomInput, RoomWithBeds, SearchResult, SessionInfo, StaffInput, StaffView,
  StockAdjustInput, StudentDetail, StudentInput, StudentListItem, StudentSelfUpdate, TrendPoint, VisitorInput, VisitorView, WalkInInput,
  DeletionRequest,
} from '@/contract/interfaces';
import type {
  Announcement, Bed, Complaint, DocumentRecord, Feedback, HostelEvent, InventoryItem, Invitation, LeaveRequest, MaintenanceTicket, Notification,
  OrganizationSettings, Payment, PayoutAccount, PendingOnlinePayment, Property, Receipt, Role, Room, StaffMember, StudentProfile, User,
  UserPreferences, VisitorRequest,
} from '@/contract/domain';
import type { AppConfig, DeviceRegistration, DeviceView, InviteDelivery, LocalFile, MobileComplaintInput } from '@/contract/mobile';

// Typed against the web contract: each method's type comes from the matching
// I*Service in contract/interfaces.ts, so a contract change breaks typecheck
// here instead of failing at runtime. Only the calls the app makes are listed.

type LoginResponse = SessionInfo & { accessToken: string; refreshToken: string };
async function keepTokens(r: LoginResponse): Promise<SessionInfo> {
  await tokens.set({ accessToken: r.accessToken, refreshToken: r.refreshToken });
  return { session: r.session, user: r.user };
}

export const auth = {
  async login(input: { role: Role; identifier: string; password: string }): Promise<SessionInfo> {
    return keepTokens(await http.post<LoginResponse>('/auth/login', input, false));
  },
  session: () => http.get<SessionInfo>('/auth/session'),
  async logout(): Promise<void> {
    const refreshToken = await tokens.refreshToken();
    try { if (refreshToken) await http.post('/auth/logout', { refreshToken }, false); } finally { await tokens.clear(); }
  },
  async logoutAll(): Promise<void> {
    try { await http.post('/auth/logout-all'); } finally { await tokens.clear(); }
  },
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    // Every other session ends; the API hands this phone a fresh one.
    await keepTokens(await http.post<LoginResponse>('/auth/change-password', { currentPassword, newPassword }));
  },
  requestPasswordReset: (identifier: string) => http.post<{ maskedDestination: string }>('/auth/forgot-password', { identifier }, false),
  resetPassword: async (token: string, password: string): Promise<void> => { await http.post('/auth/reset-password', { token, password }, false); },
  getInvitation: (token: string) => http.get<Invitation>(`/auth/invitations/${encodeURIComponent(token)}`, undefined, false),
  acceptInvitation: async (token: string, password: string): Promise<void> => { await http.post('/auth/invitations/accept', { token, password }, false); },
  updateProfile: (patch: { name?: string; phone?: string; preferences?: Partial<UserPreferences> }) => http.patch<User>('/auth/profile', patch),
  /** Residents and managers; an owner gets FORBIDDEN. Nothing is deleted straight away. */
  requestAccountDeletion: () => http.post<DeletionRequest>('/account/deletion-request'),
};

export const app = {
  config: () => http.get<AppConfig>('/app/config', undefined, false),
  registerDevice: (input: DeviceRegistration) => http.post<DeviceView>('/devices', input),
  unregisterDevice: (pushToken: string) => http.del<{ removed: number }>(`/devices/${encodeURIComponent(pushToken)}`),
};

export const properties: IPropertyService = {
  list: (filters = {}) => http.get<PropertyWithStats[]>('/properties', filters),
  get: (id) => http.get<PropertyWithStats>(`/properties/${id}`),
  create: (input: PropertyInput) => http.post<Property>('/properties', input),
  update: (id, input) => http.patch<Property>(`/properties/${id}`, input),
  setStatus: (id, status) => http.patch<Property>(`/properties/${id}/status`, { status }),
};

export const rooms: Omit<IRoomService, 'create'> = {
  list: (filters = {}) => http.get<RoomWithBeds[]>('/rooms', filters),
  createBulk: (inputs: RoomInput[]) => http.post<Room[]>('/rooms/bulk', { propertyId: inputs[0]?.propertyId, rooms: inputs }),
  update: (id, input) => http.patch<Room>(`/rooms/${id}`, input),
  setBedStatus: (bedId, status, reason) => http.patch<Bed>(`/beds/${bedId}/status`, { status, reason }),
  assignBed: async (studentId, bedId) => { await http.post('/beds/assign', { studentId, bedId }); },
  vacateBed: async (studentId) => { await http.post('/beds/vacate', { studentId }); },
};

export const students: Omit<IStudentService, 'create'> & {
  create(input: StudentInput): Promise<StudentProfile & { invite?: InviteDelivery }>;
} = {
  list: (filters = {}) => http.get<StudentListItem[]>('/students', filters),
  get: (id) => http.get<StudentDetail>(`/students/${id}`),
  me: () => http.get<StudentDetail>('/students/me'),
  create: (input) => http.post<StudentProfile & { invite?: InviteDelivery }>('/students', input),
  update: (id, patch) => http.patch<StudentProfile>(`/students/${id}`, patch),
  setStatus: (id, status) => http.patch<StudentProfile>(`/students/${id}/status`, { status }),
  nextStudentCode: () => http.get<string>('/students/next-code'),
  closeAccount: (id) => http.post<AccountClosure>(`/students/${id}/close-account`),
  updateSelf: (patch: StudentSelfUpdate) => http.patch<StudentProfile>('/students/self', patch),
};

export const payments: Pick<IPaymentService,
  'listCharges' | 'listPayments' | 'listRefunds' | 'summary' | 'recordPayment' | 'getReceipt' | 'sendReminders' | 'payNow' | 'verifyOnlinePayment'> = {
  listCharges: (filters = {}) => http.get<ChargeView[]>('/charges', filters),
  listPayments: (filters = {}) => http.get<PaymentView[]>('/payments', filters),
  listRefunds: (filters = {}) => http.get<Refund[]>('/refunds', filters),
  summary: (filters = {}) => http.get<CollectionSummary>('/payments/summary', filters),
  recordPayment: (input: RecordPaymentInput) => http.post<Payment>('/payments/record', input),
  getReceipt: (paymentId) => http.get<Receipt>(`/payments/${paymentId}/receipt`),
  sendReminders: (chargeIds) => http.post<number>('/payments/reminders', { chargeIds }),
  payNow: (chargeId, method) => http.post<Payment | PendingOnlinePayment>('/payments/pay-now', { chargeId, method }),
  verifyOnlinePayment: (input) => http.post<OnlinePaymentResult>('/payments/verify', input),
};
export const receiptPdfPath = (paymentId: string) => `/payments/${paymentId}/receipt.pdf`;

export const complaints: Pick<IComplaintService, 'list' | 'get' | 'update' | 'addComment'> & {
  create(input: MobileComplaintInput): Promise<Complaint>;
} = {
  list: (filters = {}) => http.get<ComplaintView[]>('/complaints', filters),
  get: (id) => http.get<ComplaintView>(`/complaints/${id}`),
  async create(input) {
    // Files go to storage first; the complaint then claims them by upload id.
    const attachments: string[] = [];
    for (const f of input.attachments) attachments.push(await uploadFile('complaint', f));
    return http.post<Complaint>('/complaints', { ...input, attachments });
  },
  update: (id, patch: ComplaintUpdate) => http.patch<Complaint>(`/complaints/${id}`, patch),
  addComment: (id, body, internal) => http.post<Complaint>(`/complaints/${id}/comments`, { body, internal }),
};

export const leave: ILeaveService = {
  list: (filters = {}) => http.get<LeaveView[]>('/leave', filters),
  create: (input: LeaveInput) => http.post<LeaveRequest>('/leave', input),
  decide: (id, decision, reason) => http.post<LeaveRequest>(`/leave/${id}/decide`, { decision, reason }),
  cancel: (id) => http.post<LeaveRequest>(`/leave/${id}/cancel`),
};

export const visitors: IVisitorService = {
  list: (filters = {}) => http.get<VisitorView[]>('/visitors', filters),
  create: (input: VisitorInput) => http.post<VisitorRequest>('/visitors', input),
  createWalkIn: (input: WalkInInput) => http.post<VisitorRequest>('/visitors/walk-in', input),
  decide: (id, decision, reason) => http.post<VisitorRequest>(`/visitors/${id}/decide`, { decision, reason }),
  checkIn: (id) => http.post<VisitorRequest>(`/visitors/${id}/check-in`),
  checkOut: (id) => http.post<VisitorRequest>(`/visitors/${id}/check-out`),
  cancel: (id) => http.post<VisitorRequest>(`/visitors/${id}/cancel`),
};

export const maintenance: Pick<IMaintenanceService, 'list' | 'create' | 'update'> = {
  list: (filters = {}) => http.get<MaintenanceView[]>('/maintenance', filters),
  create: (input: MaintenanceInput) => http.post<MaintenanceTicket>('/maintenance', input),
  update: (id, patch: MaintenanceUpdate) => http.patch<MaintenanceTicket>(`/maintenance/${id}`, patch),
};

export const inventory: Pick<IInventoryService, 'list' | 'transactions' | 'create' | 'adjust'> = {
  list: (filters = {}) => http.get<InventoryView[]>('/inventory', { ...filters, lowStockOnly: filters.lowStockOnly ? 'true' : undefined }),
  transactions: (filters = {}) => http.get<InventoryTxnView[]>('/inventory/transactions', filters),
  create: (input: InventoryItemInput) => http.post<InventoryItem>('/inventory', input),
  adjust: (input: StockAdjustInput) => http.post<InventoryItem>('/inventory/adjust', input),
};

export const announcements: IAnnouncementService = {
  list: (filters = {}) => http.get<AnnouncementView[]>('/announcements', filters),
  create: (input: AnnouncementInput, publish) => http.post<Announcement>('/announcements', { ...input, publish }),
  update: (id, input: AnnouncementInput) => http.patch<Announcement>(`/announcements/${id}`, input),
  publish: (id) => http.post<Announcement>(`/announcements/${id}/publish`),
  archive: (id) => http.post<Announcement>(`/announcements/${id}/archive`),
  markRead: async (id, read) => { await http.post(`/announcements/${id}/read`, { read }); },
  markAllRead: async () => { await http.post('/announcements/read-all'); },
};

export const events: Pick<IEventService, 'list' | 'create' | 'update' | 'setStatus'> = {
  list: (filters = {}) => http.get<EventView[]>('/events', filters),
  create: (input) => http.post<HostelEvent>('/events', input),
  update: (id, input) => http.patch<HostelEvent>(`/events/${id}`, input),
  setStatus: (id, status) => http.patch<HostelEvent>(`/events/${id}/status`, { status }),
};

type StaffPatch = Omit<Partial<StaffInput>, 'propertyId'> & { /** null moves the person to head office (all properties). */ propertyId?: string | null };
export const staff: Omit<IStaffService, 'create' | 'update'> & {
  create(input: StaffInput): Promise<StaffMember & { invite?: InviteDelivery }>;
  update(id: string, input: StaffPatch): Promise<StaffMember>;
} = {
  list: (filters = {}) => http.get<StaffView[]>('/staff', filters),
  create: (input) => http.post<StaffMember & { invite?: InviteDelivery }>('/staff', input),
  update: (id, input) => http.patch<StaffMember>(`/staff/${id}`, input),
  setStatus: (id, status) => http.patch<StaffMember>(`/staff/${id}/status`, { status }),
};

export const feedback: IFeedbackService = {
  list: (filters = {}) => http.get<FeedbackView[]>('/feedback', filters),
  summary: () => http.get<FeedbackSummary>('/feedback/summary'),
  mine: () => http.get<FeedbackView[]>('/feedback/mine'),
  submit: (input: FeedbackInput) => http.post<Feedback>('/feedback', input),
};

export const documents: Pick<IDocumentService, 'mine' | 'forStudent' | 'review' | 'fileUrl' | 'remove'> & {
  upload(docId: string, file: LocalFile): Promise<DocumentRecord>;
} = {
  mine: () => http.get<DocumentRecord[]>('/documents/mine'),
  forStudent: (studentId) => http.get<DocumentRecord[]>('/documents', { studentId }),
  async upload(docId, file) {
    const uploadId = await uploadFile('document', file);
    return http.post<DocumentRecord>(`/documents/${docId}/upload`, { uploadId });
  },
  remove: (docId) => http.post<DocumentRecord>(`/documents/${docId}/remove`),
  fileUrl: async (docId) => (await http.get<{ url: string }>(`/documents/${docId}/file`)).url,
  review: (docId, decision, note) => http.post<DocumentRecord>(`/documents/${docId}/review`, { decision, note }),
};

export const emergency: IEmergencyService = {
  list: (filters = {}) => http.get<EmergencyAlertView[]>('/emergency', filters),
  raise: (input) => http.post<EmergencyAlertView>('/emergency', input),
  acknowledge: (id) => http.post<EmergencyAlertView>(`/emergency/${id}/acknowledge`),
  resolve: (id, note) => http.post<EmergencyAlertView>(`/emergency/${id}/resolve`, { note }),
};

export const notifications: INotificationService = {
  list: (filters = {}) => http.get<Notification[]>('/notifications', filters),
  markRead: async (id, read) => { await http.patch(`/notifications/${id}`, { read }); },
  markAllRead: async () => { await http.patch('/notifications/read-all'); },
};

export const search: ISearchService = {
  search: (q) => http.get<SearchResult[]>('/search', { q }),
};

export const analytics: IAnalyticsService = {
  ownerOverview: (period) => http.get<OwnerOverview>('/analytics/owner-overview', { period }),
  trends: (filters) => http.get<TrendPoint[]>('/analytics/trends', filters),
  propertyComparison: () => http.get<PropertyWithStats[]>('/analytics/property-comparison'),
  managerOverview: () => http.get<ManagerOverview>('/analytics/manager-overview'),
};

export const activity: IActivityService = {
  list: (filters = {}) => http.get<ActivityView[]>('/activity', filters),
};

export const settings: ISettingsService = {
  get: () => http.get<OrganizationSettings>('/settings'),
  update: (patch) => http.patch<OrganizationSettings>('/settings', patch),
  planUsage: () => http.get<PlanUsage>('/settings/plan'),
  changePlan: (planId) => http.post<PlanUsage>('/settings/plan', { planId }),
};

export const payouts: Omit<IPayoutService, 'rename'> = {
  list: () => http.get<PayoutAccount[]>('/payout-accounts'),
  create: (input: PayoutAccountInput) => http.post<PayoutAccount>('/payout-accounts', input),
  resubmit: (id, input: PayoutAccountInput) => http.post<PayoutAccount>(`/payout-accounts/${id}/resubmit`, input),
  remove: async (id) => { await http.del(`/payout-accounts/${id}`); },
  assign: async (propertyId, payoutAccountId) => { await http.put(`/payout-accounts/properties/${propertyId}`, { payoutAccountId }); },
};
