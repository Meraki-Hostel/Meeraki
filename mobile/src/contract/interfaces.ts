// GENERATED from staypookie-frontend/src/services/interfaces.ts by scripts/sync-contract.mjs.
// Do not edit. Change the web app's file, then run `npm run sync:contract`.

import type {
  ActivityCategory, ActivityLog, Announcement, AnnouncementAudience, AnnouncementCategory, Bed, BedStatus, ChargeStatus,
  ChargeWithBalance, Complaint, ComplaintCategory, ComplaintStatus, DocumentRecord, Feedback, FeedbackCategory, HostelEvent,
  Enquiry, EnquiryBy, EnquirySource, EnquiryStatus, EventCategory, EventStatus, HostelDetails, HostelPage, HostelPhoto, HostelReviews, ID, InventoryCategory, InventoryItem, InventoryTransaction, InventoryTxnType, Invitation,
  LeaveRequest, MyReferrals, MyReview, MaintenanceCategory, MaintenanceStatus, MaintenanceTicket, Notification, NotificationCategory,
  OrganizationSettings, Payment, PaymentMethod, PayoutAccount, PayoutBusinessType, PendingOnlinePayment, Priority, RentCharge, Property, PropertyStatus, PropertyType, PublicHostel, Receipt, ReportReason, ReviewRating, Role, Room,
  RoomStatus, RoomType, Session, Shift, StaffMember, StaffRole, StaffStatus, StudentProfile, StudentStatus, SubscriptionPlan, User,
  UserPreferences, VisitorRequest,
} from './domain';

/* ---------------- Read models ---------------- */
export interface PropertyStats {
  rooms: number;
  beds: number;
  occupiedBeds: number;
  availableBeds: number;
  unavailableBeds: number;
  occupancyPct: number;
  students: number;
  expectedRent: number;
  collectedRent: number;
  /** Absent until the complaints module has a backend. */
  openComplaints?: number;
  managerName?: string;
}
export type PropertyWithStats = Property & { stats: PropertyStats };

export interface BedView extends Bed { studentName?: string; studentCode?: string }
export interface RoomWithBeds extends Room { beds: BedView[]; propertyName: string }

export interface StudentListItem extends StudentProfile {
  propertyName: string;
  roomNumber?: string;
  bedLabel?: string;
  balance: number;
}
export interface StudentDetail {
  student: StudentListItem;
  charges: ChargeWithBalance[];
  payments: Payment[];
  /** The lists below are absent until their modules have a backend (never a made-up empty list). */
  documents?: DocumentRecord[];
  complaints?: ComplaintView[];
  leaves?: LeaveView[];
  visitors?: VisitorView[];
}

export interface ChargeView extends ChargeWithBalance { studentName: string; studentCode: string; roomNumber?: string; propertyName: string }
export interface PaymentView extends Payment { studentName: string; studentCode: string; propertyName: string; period: string }
export interface CollectionSummary { expected: number; collected: number; pending: number; overdue: number; collectionPct: number; overdueCount: number; pendingCount: number }

export interface AttachmentFile { id: ID; fileName: string; contentType: string; sizeKb: number }
export interface ComplaintView extends Complaint { studentName: string; propertyName: string; roomNumber?: string; assigneeName?: string; attachmentFiles?: AttachmentFile[] }
export interface LeaveView extends LeaveRequest { studentName: string; roomNumber?: string; propertyName: string }
export interface VisitorView extends VisitorRequest { studentName: string; roomNumber?: string; propertyName: string }
export interface MaintenanceView extends MaintenanceTicket { propertyName: string; assigneeName?: string }
export interface InventoryView extends InventoryItem { propertyName: string; lowStock: boolean }
export interface InventoryTxnView extends InventoryTransaction { itemName: string; unit: string }
export interface AnnouncementView extends Announcement { propertyName: string; isRead?: boolean }
export interface EventView extends HostelEvent { propertyName: string }
export interface StaffView extends StaffMember { propertyName?: string }
export interface FeedbackView extends Feedback { studentName: string; propertyName: string }
export interface ActivityView extends ActivityLog { propertyName?: string }

export interface SessionInfo { session: Session; user: User }
/** What closing a resident's account removed. `alreadyClosed` means it was done before and nothing changed. */
export interface AccountClosure { alreadyClosed: boolean; requestsRemoved: number; filesRemoved: number; /** Files storage refused to delete; retried by closing again and by the nightly cleanup. */ filesLeft: number }
/** A request to delete one's own account and data. Nothing is deleted straight away; the hostel acts on it. */
export interface DeletionRequest { requestedAt: string; /** True when one was already sent in the last 30 days (nobody is notified again). */ alreadyRequested: boolean }

export interface SearchResult { id: string; kind: 'student' | 'room' | 'property' | 'complaint' | 'staff' | 'page' | 'notice' | 'payment'; title: string; subtitle: string; link: string }

/* ---------------- Inputs ---------------- */
export interface PasswordLoginInput { role: Role; identifier: string; password: string; remember: boolean }
export interface PropertyInput { name: string; code: string; type: PropertyType; status: PropertyStatus; locality: string; city: string; address: string; pincode: string; phone: string; baseRent: number; amenities: string[]; managerStaffId?: ID }
export interface RoomInput { propertyId?: ID; number: string; floor: number; type: RoomType; rent: number; ac: boolean; attachedBath: boolean; status?: RoomStatus }
export interface StudentInput {
  name: string; email: string; phone: string; gender: StudentProfile['gender']; dob: string; studentCode: string;
  college: string; course: string; year: number; address: string; bloodGroup: string;
  guardianName: string; guardianRelation: string; guardianPhone: string; emergencyName: string; emergencyPhone: string;
  joinedOn: string; monthlyRent: number; bedId?: ID;
  /** Admission extras: email an invitation to create a sign-in, and raise a refundable deposit. */
  sendInvite?: boolean; deposit?: number;
  /** The enquiry this resident came from; it becomes "moved in". */
  enquiryId?: ID;
}
export type StudentSelfUpdate = Pick<StudentProfile, 'email' | 'phone' | 'address' | 'emergencyName' | 'emergencyPhone' | 'bloodGroup'>;
export interface RecordPaymentInput { chargeId: ID; amount: number; method: PaymentMethod; paidOn: string; reference: string; note?: string }
export interface ChargeFilters { studentId?: ID; propertyId?: ID; period?: string; status?: ChargeStatus }
export interface PaymentFilters { studentId?: ID; propertyId?: ID; method?: PaymentMethod; from?: string; to?: string }
export interface ChargeInput { studentId: ID; kind: 'deposit' | 'other'; amount: number; description?: string; dueDate?: string }
export interface ChargeAdjustment { amount?: number; dueDate?: string; description?: string; reason: string }
export interface RefundInput { amount: number; reason: string; /** Also lower the charge (deposit returned, waiver), so the due stays settled. */ adjustCharge?: boolean }
export interface Refund { id: ID; refundNo: string; paymentId: ID; chargeId: ID; studentId: ID; amount: number; reason: string; method: 'gateway' | 'manual'; status: 'pending' | 'processed' | 'failed'; adjustCharge: boolean; createdBy: string; createdAt: string }
export interface OnlinePaymentResult { status: 'paid' | 'processing' | 'failed'; payment?: Payment }
export type EmergencyType = 'medical' | 'fire' | 'security' | 'other';
export interface EmergencyAlertView { id: ID; propertyId: ID; studentId: ID; type: EmergencyType; message: string; location: string; status: 'open' | 'acknowledged' | 'resolved'; acknowledgedBy?: string; acknowledgedAt?: string; resolvedBy?: string; resolvedAt?: string; resolutionNote?: string; createdAt: string; studentName: string; roomNumber?: string; propertyName: string }
export interface ComplaintInput { category: ComplaintCategory; title: string; description: string; priority: Priority; /** Photos or a short video, uploaded before the complaint is created. */ attachments: File[] }
export interface ComplaintUpdate { status?: ComplaintStatus; priority?: Priority; assigneeStaffId?: ID | null; note?: string }
export interface LeaveInput { from: string; to: string; destination: string; contactPhone: string; reason: string }
export interface VisitorInput { visitorName: string; visitorPhone: string; relation: string; visitDate: string; visitTime: string; purpose: string }
export interface WalkInInput extends VisitorInput { studentId: ID }
export interface MaintenanceInput { title: string; description: string; category: MaintenanceCategory; location: string; priority: Priority; assigneeStaffId?: ID; vendor?: string; estimatedCost: number; propertyId?: ID }
export interface MaintenanceUpdate { status?: MaintenanceStatus; priority?: Priority; assigneeStaffId?: ID | null; vendor?: string; estimatedCost?: number; actualCost?: number }
export interface InventoryItemInput { propertyId?: ID; name: string; sku: string; category: InventoryCategory; unit: string; quantity: number; reorderLevel: number; unitCost: number }
export interface StockAdjustInput { itemId: ID; type: InventoryTxnType; quantity: number; note: string }
export interface AnnouncementInput { title: string; body: string; category: AnnouncementCategory; audience: AnnouncementAudience }
export interface EventInput { propertyId?: ID; title: string; description: string; category: EventCategory; date: string; startTime: string; endTime: string; location: string; capacity: number; expectedAttendance: number }
export interface StaffInput { name: string; role: StaffRole; propertyId?: ID; phone: string; email: string; shift: Shift; status?: StaffStatus; sendInvite: boolean }
export interface FeedbackInput { category: FeedbackCategory; rating: Feedback['rating']; comment: string; anonymous: boolean }
export interface ActivityFilters { propertyId?: ID; category?: ActivityCategory; from?: string; to?: string; limit?: number }
export interface TrendFilters { propertyId?: ID; months: number }

export interface OwnerOverview {
  properties: number; activeProperties: number; rooms: number; beds: number; occupiedBeds: number; students: number;
  occupancyPct: number; expectedRent: number; collection: CollectionSummary; lastMonthCollectionPct: number;
}
export interface TrendPoint { period: string; label: string; occupancyPct: number; expected: number; collected: number; arrears: number; complaints: number }
export interface ManagerOverview {
  property: PropertyWithStats; collection: CollectionSummary;
  /** The rest need modules without a backend yet; absent until they exist. */
  openComplaints?: number; urgentComplaints?: number;
  pendingLeaves?: number; visitorsToday?: number; openMaintenance?: number; lowStock?: number; departuresThisWeek?: number;
}
export interface FeedbackSummary { average: number; total: number; byCategory: Array<{ category: FeedbackCategory; average: number; count: number }>; distribution: Array<{ rating: number; count: number }> }
export interface PlanUsage { plan: SubscriptionPlan; plans: SubscriptionPlan[]; properties: number; beds: number; staff: number }

/* ---------------- Services ---------------- */
export interface IAuthService {
  getSession(): Promise<SessionInfo | null>;
  loginWithPassword(input: PasswordLoginInput): Promise<SessionInfo>;
  logout(): Promise<void>;
  requestPasswordReset(identifier: string): Promise<{ maskedDestination: string }>;
  resetPassword(token: string, password: string): Promise<void>;
  getInvitation(token: string): Promise<Invitation>;
  acceptInvitation(token: string, password: string): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  /** Ends every session of this account, including this one. */
  logoutAll(): Promise<void>;
  updateProfile(patch: { name?: string; phone?: string; preferences?: Partial<UserPreferences> }): Promise<User>;
  /** Residents and managers only; an owner gets FORBIDDEN. */
  requestAccountDeletion(): Promise<DeletionRequest>;
}
export interface IPropertyService {
  list(filters?: { search?: string; status?: PropertyStatus; type?: PropertyType }): Promise<PropertyWithStats[]>;
  get(id: ID): Promise<PropertyWithStats>;
  create(input: PropertyInput): Promise<Property>;
  update(id: ID, input: Partial<PropertyInput>): Promise<Property>;
  setStatus(id: ID, status: PropertyStatus): Promise<Property>;
}
export interface PublicEnquiryInput { name: string; phone: string; filledBy: EnquiryBy; moveInMonth?: string; budget?: number; source: 'page' | 'qr'; /** A resident's personal code, from the link they shared. */ ref?: string; /** Hidden from people; a filled value marks a bot. */ website?: string }
export interface EnquiryInput extends Omit<PublicEnquiryInput, 'source' | 'website' | 'ref'> { source: 'walk_in' | 'phone'; /** Owners choose the hostel; a manager's own is used. */ propertyId?: ID }
export interface EnquiryCounts { enquiries: number; visits: number; moveIns: number }
/** Enquiries received in `month`, and how many of those have visited or moved in so far. */
export interface EnquirySummary { month: string; total: EnquiryCounts; bySource: Array<EnquiryCounts & { source: EnquirySource }> }
export interface IEnquiryService {
  /** No login: the form on a hostel's public page. */
  send(slug: string, input: PublicEnquiryInput): Promise<void>;
  list(filters?: { propertyId?: ID; status?: EnquiryStatus; month?: string }): Promise<Enquiry[]>;
  summary(filters: { month: string; propertyId?: ID }): Promise<EnquirySummary>;
  create(input: EnquiryInput): Promise<Enquiry>;
  /** `moved_in` needs the resident they became. */
  setStatus(id: ID, status: EnquiryStatus, studentId?: ID): Promise<Enquiry>;
  /** Residents of that hostel who can be linked, likely matches (same phone number) first. */
  residents(id: ID): Promise<Array<{ id: ID; name: string; likely: boolean }>>;
  /** Owner only. Takes the referral reward back, with any part already used, and unlinks the resident. */
  cancelReward(id: ID): Promise<Enquiry>;
  remove(id: ID): Promise<{ id: ID }>;
}
export interface IReferralService {
  /** The signed-in resident's own link and referrals. */
  mine(): Promise<MyReferrals>;
}
export interface ReviewInput { rating: ReviewRating; comment: string }
/** `enabled` is false when this server has no reviews at all. */
export type OwnerReviews = Partial<HostelReviews> & Pick<HostelReviews, 'count' | 'items'> & { enabled: boolean; on: boolean };
export interface IReviewService {
  mine(): Promise<MyReview>;
  /** Writes the resident's one review, or changes it. Public at once. */
  save(input: ReviewInput): Promise<MyReview>;
  remove(): Promise<MyReview>;
  /** Owner only. The owner can show all reviews or none, and reply; never edit or hide one. */
  forProperty(propertyId: ID): Promise<OwnerReviews>;
  setOn(propertyId: ID, on: boolean): Promise<OwnerReviews>;
  /** An empty reply takes the reply away. */
  reply(id: ID, reply: string): Promise<OwnerReviews>;
  /** No login. Goes to the StayPookie team, not to the hostel. */
  report(id: ID, input: { reason: ReportReason; details: string }): Promise<void>;
}
export interface HostelPageInput { slug: string; description: string }
export interface IHostelPageService {
  /** Owner only: settings of one hostel's public page. */
  get(propertyId: ID): Promise<HostelPage>;
  save(propertyId: ID, input: HostelPageInput): Promise<HostelPage>;
  /** Can be saved half-filled until the page is public. */
  saveDetails(propertyId: ID, details: HostelDetails): Promise<HostelPage>;
  /** 0 turns referral rewards off. */
  setReferralReward(propertyId: ID, amount: number): Promise<HostelPage>;
  /** Refused while anything in `missing` is still open. */
  setPublished(propertyId: ID, published: boolean): Promise<HostelPage>;
  addAgreement(propertyId: ID, file: File): Promise<HostelPage>;
  removeAgreement(propertyId: ID): Promise<HostelPage>;
  agreementPdf(propertyId: ID): Promise<Blob>;
  /** What visitors will see, also before publishing. */
  preview(propertyId: ID): Promise<PublicHostel>;
  qrPng(propertyId: ID): Promise<Blob>;
  photos(propertyId: ID): Promise<HostelPhoto[]>;
  /** The server stores resized copies only, without the photo's location or camera data. */
  addPhoto(propertyId: ID, file: File): Promise<HostelPhoto[]>;
  setPhotoCaption(propertyId: ID, photoId: ID, caption: string): Promise<HostelPhoto[]>;
  /** Every photo id in its new order; the first becomes the cover. */
  orderPhotos(propertyId: ID, ids: ID[]): Promise<HostelPhoto[]>;
  removePhoto(propertyId: ID, photoId: ID): Promise<HostelPhoto[]>;
  /** No login needed. Null when there is no published page at this link. */
  publicHostel(slug: string): Promise<PublicHostel | null>;
  /** Address of a published hostel's sample agreement. */
  publicAgreementUrl(slug: string): string;
}
export interface IRoomService {
  list(filters?: { propertyId?: ID }): Promise<RoomWithBeds[]>;
  create(input: RoomInput): Promise<Room>;
  createBulk(inputs: RoomInput[]): Promise<Room[]>;
  update(id: ID, input: Partial<RoomInput>): Promise<Room>;
  setBedStatus(bedId: ID, status: Exclude<BedStatus, 'occupied'>, reason?: string): Promise<Bed>;
  assignBed(studentId: ID, bedId: ID): Promise<void>;
  vacateBed(studentId: ID): Promise<void>;
}
export interface IStudentService {
  list(filters?: { search?: string; status?: StudentStatus; propertyId?: ID }): Promise<StudentListItem[]>;
  get(id: ID): Promise<StudentDetail>;
  me(): Promise<StudentDetail>;
  create(input: StudentInput): Promise<StudentProfile>;
  update(id: ID, patch: Partial<StudentInput>): Promise<StudentProfile>;
  setStatus(id: ID, status: StudentStatus): Promise<StudentProfile>;
  updateSelf(patch: StudentSelfUpdate): Promise<StudentProfile>;
  nextStudentCode(): Promise<string>;
  /** Owner only, for a moved-out resident: removes their personal data, files and sign-in; the money records stay. */
  closeAccount(id: ID): Promise<AccountClosure>;
}
export interface IPaymentService {
  listCharges(filters?: ChargeFilters): Promise<ChargeView[]>;
  listPayments(filters?: PaymentFilters): Promise<PaymentView[]>;
  summary(filters?: { propertyId?: ID; period?: string }): Promise<CollectionSummary>;
  recordPayment(input: RecordPaymentInput): Promise<Payment>;
  getReceipt(paymentId: ID): Promise<Receipt>;
  sendReminders(chargeIds: ID[]): Promise<number>;
  payNow(chargeId: ID, method: 'upi' | 'card' | 'netbanking'): Promise<Payment | PendingOnlinePayment>;
  /** After Razorpay Checkout: the API verifies the payment with Razorpay before crediting it. */
  verifyOnlinePayment(input: { orderId: string; paymentId: string; signature: string }): Promise<OnlinePaymentResult>;
  receiptPdf(paymentId: ID): Promise<Blob>;
  generateCharges(input?: { period?: string; propertyId?: ID }): Promise<{ created: number }>;
  createCharge(input: ChargeInput): Promise<RentCharge>;
  adjustCharge(id: ID, input: ChargeAdjustment): Promise<RentCharge>;
  refund(paymentId: ID, input: RefundInput): Promise<Refund>;
  listRefunds(filters?: { propertyId?: ID; paymentId?: ID }): Promise<Refund[]>;
}
export interface IComplaintService {
  list(filters?: { status?: ComplaintStatus; priority?: Priority; propertyId?: ID; category?: ComplaintCategory }): Promise<ComplaintView[]>;
  get(id: ID): Promise<ComplaintView>;
  create(input: ComplaintInput): Promise<Complaint>;
  update(id: ID, patch: ComplaintUpdate): Promise<Complaint>;
  addComment(id: ID, body: string, internal: boolean): Promise<Complaint>;
}
export interface ILeaveService {
  list(filters?: { status?: LeaveRequest['status'] }): Promise<LeaveView[]>;
  create(input: LeaveInput): Promise<LeaveRequest>;
  decide(id: ID, decision: 'approved' | 'rejected', reason?: string): Promise<LeaveRequest>;
  cancel(id: ID): Promise<LeaveRequest>;
}
export interface IVisitorService {
  list(filters?: { status?: VisitorRequest['status']; date?: string }): Promise<VisitorView[]>;
  create(input: VisitorInput): Promise<VisitorRequest>;
  createWalkIn(input: WalkInInput): Promise<VisitorRequest>;
  decide(id: ID, decision: 'approved' | 'rejected', reason?: string): Promise<VisitorRequest>;
  checkIn(id: ID): Promise<VisitorRequest>;
  checkOut(id: ID): Promise<VisitorRequest>;
  cancel(id: ID): Promise<VisitorRequest>;
}
export interface IMaintenanceService {
  list(filters?: { status?: MaintenanceStatus; priority?: Priority }): Promise<MaintenanceView[]>;
  create(input: MaintenanceInput): Promise<MaintenanceTicket>;
  update(id: ID, patch: MaintenanceUpdate): Promise<MaintenanceTicket>;
}
export interface IInventoryService {
  list(filters?: { propertyId?: ID; category?: InventoryCategory; lowStockOnly?: boolean }): Promise<InventoryView[]>;
  transactions(filters?: { itemId?: ID; propertyId?: ID }): Promise<InventoryTxnView[]>;
  create(input: InventoryItemInput): Promise<InventoryItem>;
  adjust(input: StockAdjustInput): Promise<InventoryItem>;
}
export interface IAnnouncementService {
  list(filters?: { status?: Announcement['status'] }): Promise<AnnouncementView[]>;
  create(input: AnnouncementInput, publish: boolean): Promise<Announcement>;
  update(id: ID, input: AnnouncementInput): Promise<Announcement>;
  publish(id: ID): Promise<Announcement>;
  archive(id: ID): Promise<Announcement>;
  markRead(id: ID, read: boolean): Promise<void>;
  markAllRead(): Promise<void>;
}
export interface IEventService {
  list(filters?: { propertyId?: ID; status?: EventStatus }): Promise<EventView[]>;
  create(input: EventInput): Promise<HostelEvent>;
  update(id: ID, input: Partial<EventInput>): Promise<HostelEvent>;
  setStatus(id: ID, status: EventStatus): Promise<HostelEvent>;
}
export interface IStaffService {
  list(filters?: { propertyId?: ID; role?: StaffRole; status?: StaffStatus }): Promise<StaffView[]>;
  create(input: StaffInput): Promise<StaffMember>;
  update(id: ID, input: Partial<StaffInput>): Promise<StaffMember>;
  setStatus(id: ID, status: StaffStatus): Promise<StaffMember>;
}
export interface IFeedbackService {
  list(filters?: { category?: FeedbackCategory }): Promise<FeedbackView[]>;
  mine(): Promise<FeedbackView[]>;
  submit(input: FeedbackInput): Promise<Feedback>;
  summary(): Promise<FeedbackSummary>;
}
export interface IDocumentService {
  mine(): Promise<DocumentRecord[]>;
  forStudent(studentId: ID): Promise<DocumentRecord[]>;
  upload(docId: ID, file: File): Promise<DocumentRecord>;
  /** Short-lived link to view the stored file. */
  fileUrl(docId: ID): Promise<string>;
  remove(docId: ID): Promise<DocumentRecord>;
  review(docId: ID, decision: 'verified' | 'rejected', note?: string): Promise<DocumentRecord>;
}
export interface INotificationService {
  list(filters?: { category?: NotificationCategory; unreadOnly?: boolean }): Promise<Notification[]>;
  markRead(id: ID, read: boolean): Promise<void>;
  markAllRead(): Promise<void>;
}
export interface IActivityService { list(filters?: ActivityFilters): Promise<ActivityView[]> }
export interface IAnalyticsService {
  ownerOverview(period?: string): Promise<OwnerOverview>;
  trends(filters: TrendFilters): Promise<TrendPoint[]>;
  propertyComparison(): Promise<PropertyWithStats[]>;
  managerOverview(): Promise<ManagerOverview>;
}
export interface ISettingsService {
  get(): Promise<OrganizationSettings>;
  update(patch: Partial<OrganizationSettings>): Promise<OrganizationSettings>;
  planUsage(): Promise<PlanUsage>;
  changePlan(planId: ID): Promise<PlanUsage>;
}
export interface PayoutAccountInput {
  label: string;
  businessType: PayoutBusinessType;
  legalName: string;
  contactName: string;
  email: string;
  phone: string;
  /** Owner's PAN for an individual or sole proprietor; the business PAN otherwise. Sent to the provider, never stored. */
  pan: string;
  gstin: string;
  address: { street: string; city: string; state: string; pincode: string };
  bank: { holderName: string; accountNumber: string; ifsc: string };
  acceptTerms: boolean;
}
export interface IPayoutService {
  list(): Promise<PayoutAccount[]>;
  create(input: PayoutAccountInput): Promise<PayoutAccount>;
  /** Finish a draft, or fix an account the provider sent back. */
  resubmit(id: ID, input: PayoutAccountInput): Promise<PayoutAccount>;
  rename(id: ID, label: string): Promise<PayoutAccount>;
  remove(id: ID): Promise<void>;
  /** Which account a hostel's online rent goes to; null turns online rent off for it. */
  assign(propertyId: ID, payoutAccountId: ID | null): Promise<void>;
}
export interface ISearchService { search(query: string): Promise<SearchResult[]> }
export interface IEmergencyService {
  list(filters?: { status?: EmergencyAlertView['status'] }): Promise<EmergencyAlertView[]>;
  raise(input: { type: EmergencyType; message: string; location?: string }): Promise<EmergencyAlertView>;
  acknowledge(id: ID): Promise<EmergencyAlertView>;
  resolve(id: ID, note?: string): Promise<EmergencyAlertView>;
}
export interface IUploadService { fileUrl(uploadId: ID): Promise<string> }

export interface Services {
  auth: IAuthService; properties: IPropertyService; rooms: IRoomService; students: IStudentService; payments: IPaymentService;
  complaints: IComplaintService; leave: ILeaveService; visitors: IVisitorService; maintenance: IMaintenanceService;
  inventory: IInventoryService; announcements: IAnnouncementService; events: IEventService; staff: IStaffService;
  feedback: IFeedbackService; documents: IDocumentService; notifications: INotificationService; activity: IActivityService;
  analytics: IAnalyticsService; settings: ISettingsService; payouts: IPayoutService; hostelPages: IHostelPageService; enquiries: IEnquiryService; referrals: IReferralService; reviews: IReviewService; search: ISearchService; emergency: IEmergencyService; uploads: IUploadService;
}
