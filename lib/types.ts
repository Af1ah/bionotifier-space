export type UserRole = "owner" | "client";

export type DeviceVendor = "adms" | "matrix";

export type DeviceSyncState = "pending" | "ready" | "failed";

/** Mirrors BioNotifier API command lifecycle states verbatim */
export type CommandState =
  | "queued"
  | "delivered"
  | "awaiting_data"
  | "acknowledged"
  | "failed"
  | "expired"
  | "cancelled"
  | "outcome_unknown";

export const TERMINAL_COMMAND_STATES: ReadonlySet<CommandState> = new Set([
  "acknowledged",
  "failed",
  "expired",
  "cancelled",
  "outcome_unknown",
]);

export type AdmsOperation =
  | "check"
  | "info"
  | "query_users"
  | "sync_time"
  | "get_time"
  | "get_capacity"
  | "log"
  | "unlock_door"
  | "clear_alarm"
  | "query_access_groups"
  | "query_access_periods"
  | "set_access_group"
  | "set_access_period"
  | "set_user_access_group"
  | "block_user"
  | "unblock_user";

export type DeviceOperation = AdmsOperation | "set_user_validity";

export type DeviceConnection = { username: string; password: string };

export interface Profile {
  id: string;
  role: UserRole;
  fullName: string;
  phone: string;
  email?: string;
  /** Exact terminal PIN preserving leading zeros (e.g. "01042") */
  bionotifierUid: string;
}

export interface Slot {
  id: string;
  name: string;
  capacity: number;
  price: number;
  currency: "INR";
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationDays: number;
  autoApprove: boolean;
  description: string;
}

export type BookingStatus = "pending" | "approved" | "rejected";
export type EnrollmentSyncStatus = "pending" | "synced" | "failed";

export interface Booking {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  slotId: string;
  passType: "biometric" | "qr";
  biophotoPath: string | null;
  qrToken: string;
  status: BookingStatus;
  deviceSyncStatus: EnrollmentSyncStatus;
  createdAt: string; // ISO UTC
  /** Latest BioNotifier command id handling enrollment/unblock */
  lastCommandId?: string;
}

export type MembershipStatus = "active" | "expiring_soon" | "expired" | "revoked";

export interface Membership {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  bionotifierUid: string; // exact PIN (preserves leading zeros)
  slotId: string;
  validFrom: string; // ISO UTC
  validUntil: string; // ISO UTC
  status: MembershipStatus;
  deviceBlocked: boolean;
  /** Tracks whether an expiry block command has already been queued for this expiry cycle */
  expiryBlockCommandId?: string;
  /** Last observed ADMS user read snapshot (must be < 5 min old for block/unblock) */
  lastUserSnapshotId?: string;
  lastUserSnapshotAt?: string;
}

export type PaymentStatus = "pending" | "paid" | "failed";

export interface Payment {
  id: string;
  bookingId: string;
  userId: string;
  userName: string;
  amount: number;
  currency: "INR";
  status: PaymentStatus;
  providerRef: string | null;
  paidAt?: string | null;
  createdAt: string;
}

export interface AccessLog {
  id: string;
  /** Matches webhook punch fingerprint or REST id for idempotent deduplication */
  externalPunchId: string;
  userId: string;
  userName: string;
  pin: string;
  deviceId: string;
  serial: string;
  direction: "IN" | "OUT";
  /** ADMS raw punch status (0 commonly IN, 1 commonly OUT) */
  rawStatus: number;
  /** ADMS verify mode (1=finger, 4=card, 15=face, 2=user id) */
  verify: number;
  punchedAt: string; // ISO UTC
}

export interface DeviceRecord {
  id: string;
  name: string;
  serial: string;
  vendor: DeviceVendor;
  location: string;
  syncState: DeviceSyncState;
  lastSeenAt: string | null;
  /** Last time our backend explicitly refreshed device status (avoids redundant API calls) */
  lastCheckedAt: string | null;
  /** Fresh ADMS access_periods snapshot UUID (< 5 min required for block_user) */
  lastPeriodSnapshotId?: string;
  lastPeriodSnapshotAt?: string;
  userCount: number;
  maxUserCount: number;
}

export interface DeviceCommand {
  id: string;
  deviceId: string;
  operation: DeviceOperation;
  parameters?: Record<string, string>;
  idempotencyKey: string;
  state: CommandState;
  returnCode: number | null;
  errorCode: string | null;
  reason: string;
  targetPin?: string;
  /** Observation receipt UUID emitted by read commands (query_users / query_access_periods) */
  observationEventId?: string;
  createdAt: string;
  expiresAt: string; // 15-minute delivery deadline per BioNotifier API docs
  updatedAt: string;
  pollAttempts: number;
}

export interface WebhookBatchRecord {
  batchId: string;
  event: "punch.created" | "webhook.test";
  punchCount: number;
  accepted: boolean;
  receivedAt: string;
  signatureValid: boolean;
  deduplicatedCount: number;
}

export interface GatewayMetrics {
  /** Workspace limit: 60 ordinary reads / min */
  readsUsedLastMin: number;
  readsLimitPerMin: number;
  /** Workspace limit: 15 writes or management reads / min */
  writesUsedLastMin: number;
  writesLimitPerMin: number;
  /** Requests served directly from local DB/cache instead of hitting BioNotifier API */
  localCacheHits: number;
  /** Duplicate commands prevented by Idempotency-Key */
  idempotentReplays: number;
  /** Active webhook ingest batches received */
  webhookBatchesReceived: number;
  /** Last targeted reconciliation timestamp */
  lastReconciledAt: string | null;
}

export interface DemoState {
  venueName: string;
  activeClientUserId: string;
  profiles: Profile[];
  slots: Slot[];
  bookings: Booking[];
  memberships: Membership[];
  payments: Payment[];
  accessLogs: AccessLog[];
  devices: DeviceRecord[];
  commands: DeviceCommand[];
  webhookBatches: WebhookBatchRecord[];
  metrics: GatewayMetrics;
}
