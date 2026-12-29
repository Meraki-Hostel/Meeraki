// GENERATED from staypookie-frontend/src/types/domain.ts by scripts/sync-contract.mjs.
// Do not edit. Change the web app's file, then run `npm run sync:contract`.

/**
 * StayPookie domain model. All dates are ISO strings (YYYY-MM-DD for dates,
 * full ISO for timestamps). IDs are stable, prefixed strings (e.g. `prop_crown`).
 */

export type ID = string;
export type ISODate = string;
export type ISODateTime = string;

/* ---------- Identity ---------- */
export type Role = 'owner' | 'manager' | 'student';

export interface User {
  id: ID;
  name: string;
  email: string;
  phone: string;
  role: Role;
  title: string;
  /** Manager: assigned property. Student: resident property. */
  propertyId?: ID;
  studentId?: ID;
  staffId?: ID;
  preferences: UserPreferences;
}

export interface UserPreferences {
  emailDigest: boolean;
  smsAlerts: boolean;
  compactTables: boolean;
}

export interface Session {
  userId: ID;
  role: Role;
  startedAt: ISODateTime;
  method: 'demo' | 'password';
}

export type InvitationStatus = 'pending' | 'accepted' | 'expired';
export interface Invitation {
  token: string;
  name: string;
  email: string;
  role: Role | 'staff';
  propertyId?: ID;
  invitedBy: string;
  status: InvitationStatus;
  expiresAt: ISODateTime;
}

/* ---------- Organization ---------- */
export interface Organization {
  id: ID;
  name: string;
  planId: ID;
}

export interface OrganizationSettings {
  orgName: string;
  legalName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  gstin: string;
  website: string;
  timezone: 'Asia/Kolkata';
  currency: 'INR';
  rentDueDay: number;
  /** Flat late fee added once per month after the grace period; 0 = off. */
  lateFeeFlat: number;
  lateFeeGraceDays: number;
  /** Charge a resident who joins mid-month only for the days they stay. */
  prorateFirstMonth: boolean;
  notifications: {
    paymentReceived: boolean;
    newComplaint: boolean;
    leaveRequests: boolean;
    lowStock: boolean;
    weeklySummary: boolean;
  };
  security: {
    twoFactor: boolean;
    sessionTimeoutMins: number;
  };
}

export type PlanTier = 'starter' | 'growth' | 'portfolio';
export interface SubscriptionPlan {
  id: ID;
  tier: PlanTier;
  name: string;
  pricePerMonth: number;
  propertyLimit: number;
  bedLimit: number;
  staffLimit: number;
  features: string[];
}

/* ---------- Property / rooms ---------- */
export type PropertyStatus = 'active' | 'onboarding' | 'inactive';
export type PropertyType = 'boys' | 'girls' | 'coed';

export interface Property {
  id: ID;
  name: string;
  code: string;
  type: PropertyType;
  status: PropertyStatus;
  city: string;
  locality: string;
  address: string;
  pincode: string;
  phone: string;
  managerStaffId?: ID;
  baseRent: number;
  amenities: string[];
  openedOn: ISODate;
  /** Index into the local illustrated facade palette. */
  imageVariant: number;
}

// ── Public hostel page: /hostel/<slug>, readable without login ───────────────
export type HostelChargeItem = 'electricity' | 'food' | 'laundry' | 'maintenance' | 'other';
/** included = part of the rent; monthly = everyone pays it; metered = depends on use; optional = only if wanted. */
export type HostelChargeKind = 'included' | 'monthly' | 'metered' | 'optional' | 'one_time' | 'not_offered';
/** `label` names an `other` charge. `amount` is set for monthly, optional and one-time charges. */
export interface HostelCharge { item: HostelChargeItem; label: string; kind: HostelChargeKind; amount?: number; note: string }
/** Price list, deposit rules and the section for parents. Empty text or no number means the owner has not filled it in. */
export interface HostelDetails {
  charges: HostelCharge[];
  /** 0 = no deposit. */
  depositAmount?: number;
  depositRule: string;
  noticeDays?: number;
  wardenName: string;
  wardenPhone: string;
  entryTimings: string;
  safety: string[];
  foodMenu: string;
  licenceNumber: string;
}
/** The owner's settings for one hostel's public page. */
export interface HostelPage {
  propertyId: ID;
  propertyName: string;
  propertyStatus: PropertyStatus;
  slug: string;
  description: string;
  published: boolean;
  publishedAt?: ISODateTime;
  details: HostelDetails;
  detailsUpdatedAt?: ISODateTime;
  /** What is still needed before the page can be published. */
  missing: string[];
  /** True while a sample agreement (PDF) is stored. */
  hasAgreement: boolean;
  /** Rupees off a resident's rent for each friend who moves in. 0 = off. */
  referralReward: number;
  /** False until the owner saves the page for the first time; `slug` is then only a suggestion. */
  saved: boolean;
  /** Full link to share. Present once saved. */
  url?: string;
}
/** A photo on the public page, as the owner manages it. The first one is the cover. `url` is a short-lived link. */
export interface HostelPhoto { id: ID; caption: string; addedAt: ISODateTime; url: string }
export interface PublicPhoto { small: string; large: string; caption: string; addedOn: ISODateTime }
/** Rooms of the same kind, grouped. Rent is per bed per month; `total` adds the fixed monthly charges and is absent until the price list is complete. */
export interface PublicRoomType { type: RoomType; ac: boolean; attachedBath: boolean; rentFrom: number; rentTo: number; totalFrom?: number; totalTo?: number; freeBeds: number }
/** Everything a visitor can read about a hostel. Never holds resident details or internal ids. */
export interface PublicHostel {
  slug: string;
  name: string;
  type: PropertyType;
  city: string;
  locality: string;
  address: string;
  pincode: string;
  phone: string;
  amenities: string[];
  description: string;
  /** In display order; the first one is the cover. */
  photos: PublicPhoto[];
  roomTypes: PublicRoomType[];
  freeBeds: number;
  details: HostelDetails;
  detailsUpdatedAt?: ISODateTime;
  hasAgreement: boolean;
  /** When a bed last changed. Absent when the hostel has no rooms yet. */
  bedsUpdatedAt?: ISODateTime;
  /** Absent unless the owner shows reviews. */
  reviews?: HostelReviews;
}

// ── Enquiries: people asking about a bed ─────────────────────────────────────
export type EnquirySource = 'page' | 'qr' | 'referral' | 'walk_in' | 'phone';
export type EnquiryStatus = 'new' | 'contacted' | 'visited' | 'moved_in' | 'not_interested';
/** For someone under 18 a parent asks, with the parent's number. */
export type EnquiryBy = 'adult' | 'parent';
export interface Enquiry {
  id: ID;
  propertyId: ID;
  propertyName: string;
  /** Empty (with `phone`) after the resident's account was closed. */
  name: string;
  phone: string;
  filledBy: EnquiryBy;
  /** YYYY-MM */
  moveInMonth?: string;
  /** Rupees per month. */
  budget?: number;
  source: EnquirySource;
  status: EnquiryStatus;
  receivedOn: ISODate;
  createdAt: ISODateTime;
  firstReplyAt?: ISODateTime;
  visitedAt?: ISODateTime;
  /** The resident they became. Set exactly while status is `moved_in`. */
  studentId?: ID;
  studentName?: string;
  /** Staff member who typed in a walk-in or call. */
  addedBy?: string;
  /** Set when the person came through a resident's personal link. */
  referrerName?: string;
  /** Rupees promised to that resident when the enquiry arrived. */
  rewardAmount?: number;
  rewardGiven?: boolean;
}
/** A resident's own link and how it is doing. Friends are never named. */
export interface MyReferrals {
  /** False while the hostel has no referral offer, or no public page. The history stays visible. */
  active: boolean;
  hostelName: string;
  /** Rupees off the rent per friend. 0 while not active. */
  reward: number;
  /** Full link to share. Present while active. */
  link?: string;
  earned: number;
  /** Earned but not yet taken off any rent. */
  left: number;
  friends: Array<{ askedOn: ISODate; status: EnquiryStatus; reward: number; rewardGiven: boolean }>;
}

// ── Reviews: public, by confirmed residents. Private `Feedback` is never shown here ──
export type ReviewRating = 1 | 2 | 3 | 4 | 5;
/** What the public and the hostel see. Never who wrote it, or the exact date. */
export interface HostelReview {
  id: ID;
  rating: ReviewRating;
  comment: string;
  /** YYYY-MM */
  month: string;
  stay: 'current' | 'past';
  /** The hostel's public answer. */
  reply?: string;
  replyMonth?: string;
}
export interface HostelReviews {
  count: number;
  /** One decimal. Absent until there are `minForAverage` reviews. */
  average?: number;
  minForAverage: number;
  items: HostelReview[];
}
/** The signed-in resident's own review. */
export interface MyReview {
  /** False while the hostel shows no reviews, and until the resident has been there 30 days and paid one rent in full. A review written before can still be deleted. */
  available: boolean;
  hostelName: string;
  /** `removedWhy` is present once the StayPookie team has removed it after a report. */
  review?: { rating: ReviewRating; comment: string; createdAt: ISODateTime; reply?: string; removedWhy?: string };
}
export type ReportReason = 'abusive' | 'false_claim' | 'private_details' | 'other';

// ── Payout accounts: where online rent is paid out ───────────────────────────
export type PayoutBusinessType =
  | 'individual' | 'proprietorship' | 'partnership' | 'llp' | 'private_limited' | 'public_limited' | 'trust' | 'society' | 'ngo';
/** Only `active` accounts receive online rent. */
export type PayoutKycStatus = 'draft' | 'submitted' | 'under_review' | 'needs_clarification' | 'active' | 'rejected' | 'suspended';

/** An owner's bank account. The account number and PAN are never returned, only the last four digits. */
export interface PayoutAccount {
  id: ID;
  label: string;
  businessType: PayoutBusinessType;
  legalName: string;
  contactName: string;
  email: string;
  phone: string;
  bankHolderName: string;
  bankLast4: string;
  ifsc: string;
  kycStatus: PayoutKycStatus;
  /** What the payment provider needs corrected, or why registration did not finish. */
  kycNote?: string;
  /** Hostels whose online rent goes to this account. */
  propertyIds: ID[];
  createdAt: string;
}

export type RoomType = 'single' | 'double' | 'triple' | 'quad';
export type RoomStatus = 'active' | 'maintenance';

export interface Room {
  id: ID;
  propertyId: ID;
  number: string;
  floor: number;
  type: RoomType;
  rent: number;
  ac: boolean;
  attachedBath: boolean;
  status: RoomStatus;
}

export type BedStatus = 'available' | 'occupied' | 'unavailable';
export interface Bed {
  id: ID;
  roomId: ID;
  propertyId: ID;
  label: string;
  status: BedStatus;
  studentId?: ID;
  unavailableReason?: string;
}

/* ---------- People ---------- */
export type StudentStatus = 'active' | 'notice' | 'pending' | 'moved_out';
export type Gender = 'male' | 'female' | 'other';

export interface StudentProfile {
  id: ID;
  studentCode: string;
  name: string;
  email: string;
  phone: string;
  gender: Gender;
  /** Absent only after the owner closed the account (see `closedAt`). */
  dob?: ISODate;
  college: string;
  course: string;
  year: number;
  propertyId: ID;
  roomId?: ID;
  bedId?: ID;
  status: StudentStatus;
  joinedOn: ISODate;
  monthlyRent: number;
  address: string;
  bloodGroup: string;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  emergencyName: string;
  emergencyPhone: string;
  /** Set when the owner closed this resident's account after a deletion request: their personal data is gone. */
  closedAt?: ISODateTime;
}

export type StaffRole = 'manager' | 'warden' | 'accountant' | 'housekeeping' | 'security' | 'cook' | 'maintenance';
export type StaffStatus = 'active' | 'invited' | 'on_leave' | 'inactive';
export type Shift = 'general' | 'morning' | 'evening' | 'night';

export interface StaffMember {
  id: ID;
  name: string;
  role: StaffRole;
  propertyId?: ID;
  phone: string;
  email: string;
  shift: Shift;
  status: StaffStatus;
  joinedOn: ISODate;
}

/* ---------- Money ---------- */
export type ChargeStatus = 'paid' | 'partial' | 'pending' | 'overdue';
export type ChargeKind = 'rent' | 'deposit' | 'late_fee' | 'other';
export interface RentCharge {
  id: ID;
  studentId: ID;
  propertyId: ID;
  kind?: ChargeKind;
  /** Billing period, YYYY-MM. */
  period: string;
  amount: number;
  dueDate: ISODate;
  description: string;
}

export type PaymentMethod = 'upi' | 'cash' | 'bank_transfer' | 'card';
/**
 * Set by the API. `captured` = money received; `simulated` = local-development payment,
 * no money moved. Pending/failed gateway attempts are never returned as payments.
 */
export type PaymentStatus = 'captured' | 'simulated';
export interface Payment {
  id: ID;
  chargeId: ID;
  studentId: ID;
  propertyId: ID;
  amount: number;
  method: PaymentMethod;
  paidOn: ISODate;
  reference: string;
  receiptNo: string;
  recordedBy: string;
  note?: string;
  status?: PaymentStatus;
}

/** Pay-now answer when a real gateway order was opened: nothing is paid until the gateway confirms. */
export interface PendingOnlinePayment {
  pending: true;
  order: { id: string; amount: number; currency: 'INR' };
  keyId: string;
}

/** Derived read model: a charge with its payment totals. */
export interface ChargeWithBalance extends RentCharge {
  /** Taken off without a payment, e.g. a referral reward. balance = amount - credit - paid. */
  credit: number;
  paid: number;
  balance: number;
  status: ChargeStatus;
}

export interface Receipt {
  receiptNo: string;
  payment: Payment;
  charge: RentCharge;
  student: Pick<StudentProfile, 'id' | 'name' | 'studentCode' | 'phone'>;
  property: Pick<Property, 'id' | 'name' | 'address'>;
  roomLabel: string;
}

/* ---------- Requests ---------- */
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type ComplaintStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type ComplaintCategory = 'electrical' | 'plumbing' | 'cleaning' | 'internet' | 'food' | 'furniture' | 'security' | 'other';

export interface ComplaintComment {
  id: ID;
  authorName: string;
  authorRole: Role;
  body: string;
  internal: boolean;
  createdAt: ISODateTime;
}

export interface ComplaintStatusHistory {
  id: ID;
  status: ComplaintStatus;
  changedBy: string;
  note?: string;
  at: ISODateTime;
}

export interface Complaint {
  id: ID;
  ticketNo: string;
  propertyId: ID;
  studentId: ID;
  roomId?: ID;
  category: ComplaintCategory;
  title: string;
  description: string;
  priority: Priority;
  status: ComplaintStatus;
  assigneeStaffId?: ID;
  attachments: string[];
  comments: ComplaintComment[];
  history: ComplaintStatusHistory[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export interface LeaveRequest {
  id: ID;
  studentId: ID;
  propertyId: ID;
  from: ISODate;
  to: ISODate;
  destination: string;
  contactPhone: string;
  reason: string;
  status: LeaveStatus;
  decisionReason?: string;
  decidedBy?: string;
  decidedAt?: ISODateTime;
  createdAt: ISODateTime;
}

export type VisitorStatus = 'pending' | 'approved' | 'rejected' | 'checked_in' | 'checked_out' | 'cancelled';
export type VisitorSource = 'request' | 'walk_in';
export interface VisitorRequest {
  id: ID;
  studentId: ID;
  propertyId: ID;
  source: VisitorSource;
  visitorName: string;
  visitorPhone: string;
  relation: string;
  visitDate: ISODate;
  visitTime: string;
  purpose: string;
  status: VisitorStatus;
  decisionReason?: string;
  checkInAt?: ISODateTime;
  checkOutAt?: ISODateTime;
  createdAt: ISODateTime;
}
/** A visitor log row is a request that has reached check-in. */
export type VisitorLog = VisitorRequest & { checkInAt: ISODateTime };

export type MaintenanceStatus = 'open' | 'assigned' | 'in_progress' | 'on_hold' | 'completed';
export type MaintenanceCategory = 'electrical' | 'plumbing' | 'carpentry' | 'painting' | 'appliance' | 'civil' | 'pest_control';
export interface MaintenanceTicket {
  id: ID;
  ticketNo: string;
  propertyId: ID;
  title: string;
  description: string;
  category: MaintenanceCategory;
  location: string;
  priority: Priority;
  status: MaintenanceStatus;
  assigneeStaffId?: ID;
  vendor?: string;
  estimatedCost: number;
  actualCost?: number;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

/* ---------- Inventory ---------- */
export type InventoryCategory = 'linen' | 'furniture' | 'kitchen' | 'cleaning' | 'electrical' | 'stationery' | 'safety';
export interface InventoryItem {
  id: ID;
  propertyId: ID;
  name: string;
  sku: string;
  category: InventoryCategory;
  unit: string;
  quantity: number;
  reorderLevel: number;
  unitCost: number;
  updatedAt: ISODateTime;
}

export type InventoryTxnType = 'in' | 'out';
export interface InventoryTransaction {
  id: ID;
  itemId: ID;
  propertyId: ID;
  type: InventoryTxnType;
  quantity: number;
  note: string;
  by: string;
  at: ISODateTime;
}

/* ---------- Communication ---------- */
export type AnnouncementStatus = 'draft' | 'published' | 'archived';
export type AnnouncementCategory = 'general' | 'maintenance' | 'mess' | 'event' | 'urgent';
export interface AnnouncementAudience {
  type: 'all' | 'floors' | 'rooms';
  values: string[];
}
export interface Announcement {
  id: ID;
  propertyId: ID;
  title: string;
  body: string;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  status: AnnouncementStatus;
  author: string;
  createdAt: ISODateTime;
  publishedAt?: ISODateTime;
  /** Student IDs who marked this as read. */
  readBy: ID[];
}

export type EventStatus = 'scheduled' | 'completed' | 'cancelled';
export type EventCategory = 'cultural' | 'sports' | 'workshop' | 'festival' | 'meeting' | 'health';
export interface HostelEvent {
  id: ID;
  propertyId: ID;
  title: string;
  description: string;
  category: EventCategory;
  date: ISODate;
  startTime: string;
  endTime: string;
  location: string;
  capacity: number;
  expectedAttendance: number;
  status: EventStatus;
  createdBy: string;
}

export type FeedbackCategory = 'food' | 'cleanliness' | 'staff' | 'facilities' | 'security' | 'internet' | 'other';
export interface Feedback {
  id: ID;
  propertyId: ID;
  studentId: ID;
  category: FeedbackCategory;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  anonymous: boolean;
  createdAt: ISODateTime;
}

export type DocumentType = 'id_proof' | 'admission_letter' | 'photo' | 'police_verification' | 'rent_agreement' | 'medical';
export type DocumentStatus = 'missing' | 'uploaded' | 'verified' | 'rejected';
export interface DocumentRecord {
  id: ID;
  studentId: ID;
  type: DocumentType;
  status: DocumentStatus;
  fileName?: string;
  fileSizeKb?: number;
  uploadedAt?: ISODateTime;
  note?: string;
}

export type NotificationCategory = 'payment' | 'complaint' | 'leave' | 'visitor' | 'notice' | 'event' | 'maintenance' | 'inventory' | 'enquiry' | 'system';
export interface Notification {
  id: ID;
  recipientUserId: ID;
  title: string;
  body: string;
  category: NotificationCategory;
  link?: string;
  read: boolean;
  createdAt: ISODateTime;
}

export type ActivityCategory =
  | 'student' | 'payment' | 'complaint' | 'leave' | 'visitor' | 'maintenance'
  | 'inventory' | 'announcement' | 'event' | 'room' | 'property' | 'staff' | 'settings' | 'feedback' | 'enquiry';
export interface ActivityLog {
  id: ID;
  propertyId?: ID;
  actorName: string;
  actorRole: Role | 'system';
  category: ActivityCategory;
  message: string;
  link?: string;
  createdAt: ISODateTime;
}

/** Monthly snapshot used for analytics history before the live month. */
export interface MonthlySnapshot {
  propertyId: ID;
  period: string;
  occupancyPct: number;
  expected: number;
  collected: number;
  complaints: number;
}
