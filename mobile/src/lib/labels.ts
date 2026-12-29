import type {
  ActivityCategory, AnnouncementCategory, ComplaintCategory, ComplaintStatus, DocumentType, EventCategory, FeedbackCategory, Gender, InventoryCategory, MaintenanceCategory,
  PaymentMethod, PayoutBusinessType, Priority, PropertyStatus, PropertyType, RoomType, Shift, StaffRole, StaffStatus, StudentStatus,
} from '@/contract/domain';
import type { EmergencyType } from '@/contract/interfaces';

type Opt<T extends string> = { value: T; label: string }[];

export const COMPLAINT_CATEGORIES: Opt<ComplaintCategory> = [
  { value: 'electrical', label: 'Electrical' }, { value: 'plumbing', label: 'Plumbing' }, { value: 'cleaning', label: 'Cleaning' },
  { value: 'internet', label: 'Internet' }, { value: 'food', label: 'Food' }, { value: 'furniture', label: 'Furniture' },
  { value: 'security', label: 'Security' }, { value: 'other', label: 'Other' },
];
export const PRIORITIES: Opt<Priority> = [
  { value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'urgent', label: 'Urgent' },
];
export const MAINTENANCE_CATEGORIES: Opt<MaintenanceCategory> = [
  { value: 'electrical', label: 'Electrical' }, { value: 'plumbing', label: 'Plumbing' }, { value: 'carpentry', label: 'Carpentry' },
  { value: 'painting', label: 'Painting' }, { value: 'appliance', label: 'Appliance' }, { value: 'civil', label: 'Civil' },
  { value: 'pest_control', label: 'Pest control' },
];
export const COMPLAINT_STATUSES: Opt<ComplaintStatus> = [
  { value: 'open', label: 'Open' }, { value: 'in_progress', label: 'In progress' }, { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' },
];
export const FEEDBACK_CATEGORIES: Opt<FeedbackCategory> = [
  { value: 'food', label: 'Food' }, { value: 'cleanliness', label: 'Cleanliness' }, { value: 'staff', label: 'Staff' },
  { value: 'facilities', label: 'Facilities' }, { value: 'security', label: 'Security' }, { value: 'internet', label: 'Internet' }, { value: 'other', label: 'Other' },
];
export const EMERGENCY_TYPES: Opt<EmergencyType> = [
  { value: 'medical', label: 'Medical' }, { value: 'fire', label: 'Fire' }, { value: 'security', label: 'Security' }, { value: 'other', label: 'Other' },
];
/** Methods a manager records by hand (online payments come from the gateway). */
export const RECORD_METHODS: Opt<PaymentMethod> = [
  { value: 'cash', label: 'Cash' }, { value: 'upi', label: 'UPI' }, { value: 'bank_transfer', label: 'Bank transfer' }, { value: 'card', label: 'Card' },
];
export const ANNOUNCEMENT_CATEGORIES: Opt<AnnouncementCategory> = [
  { value: 'general', label: 'General' }, { value: 'maintenance', label: 'Maintenance' }, { value: 'mess', label: 'Mess' },
  { value: 'event', label: 'Event' }, { value: 'urgent', label: 'Urgent' },
];
export const EVENT_CATEGORIES: Opt<EventCategory> = [
  { value: 'cultural', label: 'Cultural' }, { value: 'sports', label: 'Sports' }, { value: 'workshop', label: 'Workshop' },
  { value: 'festival', label: 'Festival' }, { value: 'meeting', label: 'Meeting' }, { value: 'health', label: 'Health' },
];
export const INVENTORY_CATEGORIES: Opt<InventoryCategory> = [
  { value: 'linen', label: 'Linen' }, { value: 'furniture', label: 'Furniture' }, { value: 'kitchen', label: 'Kitchen' },
  { value: 'cleaning', label: 'Cleaning' }, { value: 'electrical', label: 'Electrical' }, { value: 'stationery', label: 'Stationery' },
  { value: 'safety', label: 'Safety' },
];
export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  id_proof: 'ID proof', admission_letter: 'Admission letter', photo: 'Photo', police_verification: 'Police verification',
  rent_agreement: 'Rent agreement', medical: 'Medical certificate',
};
export const METHOD_LABELS: Record<PaymentMethod, string> = { cash: 'Cash', upi: 'UPI', bank_transfer: 'Bank transfer', card: 'Card' };

export const PROPERTY_TYPES: Opt<PropertyType> = [
  { value: 'boys', label: 'Boys' }, { value: 'girls', label: 'Girls' }, { value: 'coed', label: 'Co-ed' },
];
export const PROPERTY_STATUSES: Opt<PropertyStatus> = [
  { value: 'active', label: 'Active' }, { value: 'onboarding', label: 'Onboarding' }, { value: 'inactive', label: 'Inactive' },
];
export const AMENITIES = ['Wi-Fi', 'Mess', 'Laundry', 'CCTV', 'Power backup', 'Study room', 'Gym', 'AC rooms', 'Parking', 'Biometric entry', 'Co-working lounge'];
export const ROOM_TYPES: Opt<RoomType> = [
  { value: 'single', label: 'Single' }, { value: 'double', label: 'Double' }, { value: 'triple', label: 'Triple' }, { value: 'quad', label: 'Quad' },
];
export const BEDS_IN: Record<RoomType, number> = { single: 1, double: 2, triple: 3, quad: 4 };
export const STAFF_ROLES: Opt<StaffRole> = [
  { value: 'manager', label: 'Manager' }, { value: 'warden', label: 'Warden' }, { value: 'accountant', label: 'Accountant' },
  { value: 'housekeeping', label: 'Housekeeping' }, { value: 'security', label: 'Security' }, { value: 'cook', label: 'Cook' },
  { value: 'maintenance', label: 'Maintenance' },
];
export const SHIFTS: Opt<Shift> = [
  { value: 'general', label: 'General (9 am – 6 pm)' }, { value: 'morning', label: 'Morning (6 am – 2 pm)' },
  { value: 'evening', label: 'Evening (2 pm – 10 pm)' }, { value: 'night', label: 'Night (10 pm – 6 am)' },
];
export const STAFF_STATUSES: Opt<StaffStatus> = [
  { value: 'active', label: 'Active' }, { value: 'on_leave', label: 'On leave' }, { value: 'inactive', label: 'Inactive' },
];
export const STUDENT_STATUSES: Opt<StudentStatus> = [
  { value: 'active', label: 'Active' }, { value: 'notice', label: 'On notice' }, { value: 'pending', label: 'Awaiting bed' }, { value: 'moved_out', label: 'Moved out' },
];
export const GENDERS: Opt<Gender> = [
  { value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' },
];
export const GUARDIAN_RELATIONS = ['Father', 'Mother', 'Uncle', 'Aunt', 'Sibling', 'Other'];
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
export const ACTIVITY_CATEGORIES: Opt<ActivityCategory> = [
  { value: 'student', label: 'Residents' }, { value: 'payment', label: 'Payments' }, { value: 'complaint', label: 'Complaints' },
  { value: 'leave', label: 'Leave' }, { value: 'visitor', label: 'Visitors' }, { value: 'maintenance', label: 'Maintenance' },
  { value: 'inventory', label: 'Inventory' }, { value: 'announcement', label: 'Announcements' }, { value: 'event', label: 'Events' },
  { value: 'room', label: 'Rooms' }, { value: 'property', label: 'Properties' }, { value: 'staff', label: 'Staff' },
  { value: 'settings', label: 'Settings' }, { value: 'feedback', label: 'Feedback' },
];
export const BUSINESS_TYPES: Opt<PayoutBusinessType> = [
  { value: 'individual', label: 'Individual (I own the hostel myself)' }, { value: 'proprietorship', label: 'Sole proprietorship' },
  { value: 'partnership', label: 'Partnership firm' }, { value: 'llp', label: 'LLP' }, { value: 'private_limited', label: 'Private limited company' },
  { value: 'public_limited', label: 'Public limited company' }, { value: 'trust', label: 'Trust' }, { value: 'society', label: 'Society' }, { value: 'ngo', label: 'NGO' },
];
/** Plain strings as picker options. */
export const asOptions = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }));
