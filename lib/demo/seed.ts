import type { DemoState } from "@/lib/types";

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

function minsAgoIso(mins: number): string {
  return new Date(Date.now() - mins * 60 * 1000).toISOString();
}

function daysFromNowIso(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function minsFromNowIso(mins: number): string {
  return new Date(Date.now() + mins * 60 * 1000).toISOString();
}

function punchAtTodayHour(hour: number, minute: number): string {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  if (d.getTime() > Date.now()) {
    d.setDate(d.getDate() - 1);
  }
  return d.toISOString();
}

export function createSeedState(): DemoState {
  return {
    venueName: "IronCore Gym",
    activeClientUserId: "u-01",
    devices: [
      {
        id: "12",
        name: "Main Flap Barrier",
        serial: "AEXY182960104",
        vendor: "adms",
        location: "Ground Lobby",
        syncState: "ready",
        lastSeenAt: minsAgoIso(2),
        lastCheckedAt: minsAgoIso(4),
        lastPeriodSnapshotId: "evt-period-001",
        lastPeriodSnapshotAt: minsAgoIso(3), // fresh (< 5m)
        userCount: 142,
        maxUserCount: 3000,
      },
      {
        id: "14",
        name: "Strength Studio Reader",
        serial: "AEXY182960218",
        vendor: "adms",
        location: "Level 2",
        syncState: "ready",
        lastSeenAt: minsAgoIso(18),
        lastCheckedAt: minsAgoIso(18),
        userCount: 142,
        maxUserCount: 3000,
      },
    ],
    slots: [
      {
        id: "slot-morning",
        name: "Morning Strength Batch",
        capacity: 40,
        price: 1800,
        currency: "INR",
        startTime: "06:00",
        endTime: "10:00",
        durationDays: 30,
        autoApprove: true,
        description: "Peak morning access with flap barrier & locker entry.",
      },
      {
        id: "slot-open",
        name: "All-Day Open Floor",
        capacity: 40,
        price: 2400,
        currency: "INR",
        startTime: "06:00",
        endTime: "22:00",
        durationDays: 30,
        autoApprove: false,
        description: "Unlimited entry across lobby barrier & strength studio.",
      },
      {
        id: "slot-evening",
        name: "Evening Express Batch",
        capacity: 30,
        price: 1600,
        currency: "INR",
        startTime: "17:00",
        endTime: "21:00",
        durationDays: 30,
        autoApprove: false,
        description: "Structured evening slot — owner approves biophoto first.",
      },
    ],
    profiles: [
      { id: "owner-1", role: "owner", fullName: "Aflah K.", phone: "+919847000001", email: "owner@ironcore.example", bionotifierUid: "00001" },
      { id: "u-01", role: "client", fullName: "Rohan Nair", phone: "+919847010420", email: "rohan@ironcore.example", bionotifierUid: "01042" },
      { id: "u-02", role: "client", fullName: "Ananya Menon", phone: "+919847010431", bionotifierUid: "01043" },
      { id: "u-03", role: "client", fullName: "Vikram Das", phone: "+919847010442", bionotifierUid: "01044" },
      { id: "u-04", role: "client", fullName: "Meera Pillai", phone: "+919847010453", bionotifierUid: "01045" },
      { id: "u-05", role: "client", fullName: "Siddharth Rao", phone: "+919847010464", bionotifierUid: "01046" },
      { id: "u-06", role: "client", fullName: "Fathima Salim", phone: "+919847010475", bionotifierUid: "01047" },
      { id: "u-07", role: "client", fullName: "Arjun Verma", phone: "+919847010486", bionotifierUid: "01048" },
      { id: "u-08", role: "client", fullName: "Sneha Krishnan", phone: "+919847010497", bionotifierUid: "01049" },
      { id: "u-09", role: "client", fullName: "Karthik Iyer", phone: "+919847010508", bionotifierUid: "01050" },
      { id: "u-10", role: "client", fullName: "Neha Thomas", phone: "+919847010519", bionotifierUid: "01051" },
      { id: "u-11", role: "client", fullName: "Dev Patel", phone: "+919847010520", bionotifierUid: "01052" },
      { id: "u-12", role: "client", fullName: "Priya Sharma", phone: "+919847010531", bionotifierUid: "01053" },
    ],
    memberships: [
      { id: "m-01", userId: "u-01", userName: "Rohan Nair", userPhone: "+919847010420", bionotifierUid: "01042", slotId: "slot-morning", validFrom: daysFromNowIso(-26), validUntil: daysFromNowIso(4), status: "expiring_soon", deviceBlocked: false, lastUserSnapshotId: "evt-usr-01042", lastUserSnapshotAt: minsAgoIso(2) },
      { id: "m-02", userId: "u-02", userName: "Ananya Menon", userPhone: "+919847010431", bionotifierUid: "01043", slotId: "slot-open", validFrom: daysFromNowIso(-12), validUntil: daysFromNowIso(18), status: "active", deviceBlocked: false },
      { id: "m-03", userId: "u-03", userName: "Vikram Das", userPhone: "+919847010442", bionotifierUid: "01044", slotId: "slot-evening", validFrom: daysFromNowIso(-28), validUntil: daysFromNowIso(2), status: "expiring_soon", deviceBlocked: false },
      { id: "m-04", userId: "u-04", userName: "Meera Pillai", userPhone: "+919847010453", bionotifierUid: "01045", slotId: "slot-open", validFrom: daysFromNowIso(-24), validUntil: daysFromNowIso(6), status: "expiring_soon", deviceBlocked: false },
      { id: "m-05", userId: "u-05", userName: "Siddharth Rao", userPhone: "+919847010464", bionotifierUid: "01046", slotId: "slot-morning", validFrom: daysFromNowIso(-32), validUntil: daysFromNowIso(-2), status: "expired", deviceBlocked: false, lastUserSnapshotId: "evt-usr-01046", lastUserSnapshotAt: minsAgoIso(9) },
      { id: "m-06", userId: "u-06", userName: "Fathima Salim", userPhone: "+919847010475", bionotifierUid: "01047", slotId: "slot-open", validFrom: daysFromNowIso(-10), validUntil: daysFromNowIso(20), status: "active", deviceBlocked: false },
      { id: "m-07", userId: "u-07", userName: "Arjun Verma", userPhone: "+919847010486", bionotifierUid: "01048", slotId: "slot-morning", validFrom: daysFromNowIso(-5), validUntil: daysFromNowIso(25), status: "active", deviceBlocked: false },
      { id: "m-08", userId: "u-08", userName: "Sneha Krishnan", userPhone: "+919847010497", bionotifierUid: "01049", slotId: "slot-evening", validFrom: daysFromNowIso(-8), validUntil: daysFromNowIso(22), status: "active", deviceBlocked: false },
      { id: "m-09", userId: "u-09", userName: "Karthik Iyer", userPhone: "+919847010508", bionotifierUid: "01050", slotId: "slot-open", validFrom: daysFromNowIso(-14), validUntil: daysFromNowIso(16), status: "active", deviceBlocked: false },
      { id: "m-10", userId: "u-10", userName: "Neha Thomas", userPhone: "+919847010519", bionotifierUid: "01051", slotId: "slot-morning", validFrom: daysFromNowIso(-16), validUntil: daysFromNowIso(14), status: "active", deviceBlocked: false },
      { id: "m-11", userId: "u-11", userName: "Dev Patel", userPhone: "+919847010520", bionotifierUid: "01052", slotId: "slot-evening", validFrom: daysFromNowIso(-3), validUntil: daysFromNowIso(27), status: "active", deviceBlocked: false },
      { id: "m-12", userId: "u-12", userName: "Priya Sharma", userPhone: "+919847010531", bionotifierUid: "01053", slotId: "slot-open", validFrom: daysFromNowIso(-1), validUntil: daysFromNowIso(29), status: "active", deviceBlocked: false },
    ],
    bookings: [
      {
        id: "bk-101",
        userId: "u-01",
        userName: "Rohan Nair",
        userPhone: "+919847010420",
        slotId: "slot-morning",
        passType: "biometric",
        biophotoPath: "biophotos/u-01.jpg",
        qrToken: "BN-QR-01042-ROHAN",
        status: "approved",
        deviceSyncStatus: "synced",
        createdAt: daysFromNowIso(-26),
        lastCommandId: "cmd-seed-101",
      },
      {
        id: "bk-102",
        userId: "u-pending-1",
        userName: "Aarav Menon",
        userPhone: "+919847099111",
        slotId: "slot-open",
        passType: "biometric",
        biophotoPath: "biophotos/u-pending-1.jpg",
        qrToken: "BN-QR-01054-AARAV",
        status: "pending",
        deviceSyncStatus: "pending",
        createdAt: hoursAgoIso(2),
      },
      {
        id: "bk-103",
        userId: "u-pending-2",
        userName: "Diya George",
        userPhone: "+919847099222",
        slotId: "slot-evening",
        passType: "qr",
        biophotoPath: null,
        qrToken: "BN-QR-01055-DIYA",
        status: "pending",
        deviceSyncStatus: "pending",
        createdAt: minsAgoIso(35),
      },
    ],
    payments: [
      { id: "pay-101", bookingId: "bk-101", userId: "u-01", userName: "Rohan Nair", amount: 1800, currency: "INR", status: "paid", providerRef: "UPI-48392011", paidAt: daysFromNowIso(-26), createdAt: daysFromNowIso(-26) },
      { id: "pay-102", bookingId: "bk-102", userId: "u-pending-1", userName: "Aarav Menon", amount: 2400, currency: "INR", status: "paid", providerRef: "RZP-pay_98421", paidAt: hoursAgoIso(2), createdAt: hoursAgoIso(2) },
      { id: "pay-103", bookingId: "bk-103", userId: "u-pending-2", userName: "Diya George", amount: 1600, currency: "INR", status: "pending", providerRef: null, createdAt: minsAgoIso(35) },
    ],
    accessLogs: [
      { id: "al-1", externalPunchId: "fp-seed-001", userId: "u-01", userName: "Rohan Nair", pin: "01042", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 15, punchedAt: punchAtTodayHour(6, 15) },
      { id: "al-2", externalPunchId: "fp-seed-002", userId: "u-02", userName: "Ananya Menon", pin: "01043", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 1, punchedAt: punchAtTodayHour(6, 42) },
      { id: "al-3", externalPunchId: "fp-seed-003", userId: "u-04", userName: "Meera Pillai", pin: "01045", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 15, punchedAt: punchAtTodayHour(7, 10) },
      { id: "al-4", externalPunchId: "fp-seed-004", userId: "u-06", userName: "Fathima Salim", pin: "01047", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 4, punchedAt: punchAtTodayHour(7, 25) },
      { id: "al-5", externalPunchId: "fp-seed-005", userId: "u-07", userName: "Arjun Verma", pin: "01048", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 15, punchedAt: punchAtTodayHour(7, 48) },
      { id: "al-6", externalPunchId: "fp-seed-006", userId: "u-09", userName: "Karthik Iyer", pin: "01050", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 1, punchedAt: punchAtTodayHour(8, 5) },
      { id: "al-7", externalPunchId: "fp-seed-007", userId: "u-10", userName: "Neha Thomas", pin: "01051", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 15, punchedAt: punchAtTodayHour(8, 12) },
      { id: "al-8", externalPunchId: "fp-seed-008", userId: "u-12", userName: "Priya Sharma", pin: "01053", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 1, punchedAt: punchAtTodayHour(8, 20) },
      { id: "al-9", externalPunchId: "fp-seed-009", userId: "u-03", userName: "Vikram Das", pin: "01044", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 1, punchedAt: punchAtTodayHour(17, 30) },
      { id: "al-10", externalPunchId: "fp-seed-010", userId: "u-08", userName: "Sneha Krishnan", pin: "01049", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 15, punchedAt: punchAtTodayHour(18, 10) },
      { id: "al-11", externalPunchId: "fp-seed-011", userId: "u-11", userName: "Dev Patel", pin: "01052", deviceId: "12", serial: "AEXY182960104", direction: "IN", rawStatus: 0, verify: 1, punchedAt: punchAtTodayHour(18, 45) },
      { id: "al-12", externalPunchId: "fp-seed-012", userId: "u-03", userName: "Vikram Das", pin: "01044", deviceId: "12", serial: "AEXY182960104", direction: "OUT", rawStatus: 1, verify: 1, punchedAt: punchAtTodayHour(19, 5) },
    ],
    commands: [
      {
        id: "cmd-seed-101",
        deviceId: "12",
        operation: "query_users",
        parameters: { pin: "01042" },
        idempotencyKey: "query-user-01042-seed0001",
        state: "acknowledged",
        returnCode: 0,
        errorCode: null,
        reason: "Refresh ADMS user snapshot before enrollment check",
        targetPin: "01042",
        observationEventId: "evt-usr-01042",
        createdAt: minsAgoIso(6),
        expiresAt: minsFromNowIso(9),
        updatedAt: minsAgoIso(5),
        pollAttempts: 1,
      },
      {
        id: "cmd-seed-102",
        deviceId: "12",
        operation: "query_access_periods",
        idempotencyKey: "query-periods-dev12-seed0001",
        state: "acknowledged",
        returnCode: 0,
        errorCode: null,
        reason: "Refresh daily period snapshot for ADMS block/unblock",
        observationEventId: "evt-period-001",
        createdAt: minsAgoIso(4),
        expiresAt: minsFromNowIso(11),
        updatedAt: minsAgoIso(3),
        pollAttempts: 1,
      },
    ],
    webhookBatches: [
      {
        batchId: "4944cf12-9a39-4d02-a097-47a19b37f48e",
        event: "punch.created",
        punchCount: 4,
        accepted: true,
        receivedAt: minsAgoIso(12),
        signatureValid: true,
        deduplicatedCount: 0,
      },
      {
        batchId: "7a12bb09-5e41-4c22-910a-9b81ef2100c3",
        event: "webhook.test",
        punchCount: 0,
        accepted: true,
        receivedAt: hoursAgoIso(3),
        signatureValid: true,
        deduplicatedCount: 0,
      },
    ],
    metrics: {
      readsUsedLastMin: 2,
      readsLimitPerMin: 60,
      writesUsedLastMin: 1,
      writesLimitPerMin: 15,
      localCacheHits: 48,
      idempotentReplays: 1,
      webhookBatchesReceived: 2,
      lastReconciledAt: hoursAgoIso(3),
    },
  };
}
