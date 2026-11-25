import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

/**
 * Dispatches an SMS message via configured webhook/provider or logs safely as a stub
 * when SMS credentials are not configured.
 */
export async function sendSms({ to, message, category = "GENERAL", metadata = {} }) {
  const recipient = String(to || "").trim();
  const body = String(message || "").trim();
  if (!recipient || !body) {
    return {
      delivered: false,
      skipped: true,
      channel: "SMS_STUB",
      reason: "Missing recipient phone or message body",
    };
  }

  const messageId = `sms-${randomUUID().slice(0, 12)}`;
  const hasProviderWebhook = Boolean(
    env.SMS_WEBHOOK_URL && env.SMS_API_KEY && env.NODE_ENV !== "test",
  );

  if (!hasProviderWebhook) {
    logger.info(
      {
        messageId,
        to: recipient,
        senderId: env.SMS_SENDER_ID || "SchoolSMIS",
        provider: env.SMS_PROVIDER || "stub",
        category,
        metadata,
      },
      "SMS dispatched via stub (configure SMS_WEBHOOK_URL and SMS_API_KEY for live SMS delivery)",
    );
    return {
      delivered: false,
      skipped: true,
      channel: "SMS_STUB",
      messageId,
      to: recipient,
    };
  }

  try {
    const response = await fetch(env.SMS_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.SMS_API_KEY}`,
      },
      body: JSON.stringify({
        senderId: env.SMS_SENDER_ID || "SchoolSMIS",
        provider: env.SMS_PROVIDER || "webhook",
        to: recipient,
        message: body,
        category,
        metadata,
      }),
    });

    if (!response.ok) {
      logger.warn(
        { messageId, to: recipient, status: response.status, category },
        "SMS webhook delivery returned non-OK status",
      );
      return {
        delivered: false,
        skipped: false,
        channel: "SMS_WEBHOOK",
        messageId,
        error: `SMS provider responded with ${response.status}`,
      };
    }

    return {
      delivered: true,
      skipped: false,
      channel: "SMS_WEBHOOK",
      messageId,
      to: recipient,
    };
  } catch (error) {
    logger.warn(
      { messageId, to: recipient, err: error?.message, category },
      "SMS webhook delivery failed",
    );
    return {
      delivered: false,
      skipped: false,
      channel: "SMS_WEBHOOK",
      messageId,
      error: error?.message || "SMS dispatch failed",
    };
  }
}

export async function sendStudentPickupSms({
  to,
  parentName,
  studentName,
  pickedUpByName,
  pickedUpByRelation,
  reason,
  releasedAt,
}) {
  const timeText = releasedAt
    ? new Date(releasedAt).toISOString().slice(0, 16).replace("T", " ")
    : "just now";
  const reasonLabel = String(reason || "EARLY_RELEASE")
    .toLowerCase()
    .replaceAll("_", " ");
  const message = `School SMIS Notice: ${studentName} was signed out for ${reasonLabel} at ${timeText} by ${pickedUpByName} (${pickedUpByRelation}). Contact the school office if unexpected.`;

  return sendSms({
    to,
    message,
    category: "STUDENT_PICKUP",
    metadata: { parentName, studentName, pickedUpByName },
  });
}

export async function sendStudentTransitionSms({
  to,
  parentName,
  studentName,
  eventType,
  effectiveDate,
  referenceNo,
  summary,
}) {
  const labelMap = {
    GRADUATION: "graduated",
    TRANSFER_OUT: "completed a transfer out",
    SUSPENSION: "been placed on suspension",
    EXPULSION: "been expelled",
    WITHDRAWAL: "been withdrawn",
    REINSTATEMENT: "been reinstated",
    RE_ADMISSION: "been re-admitted",
  };
  const phrase = labelMap[eventType] || "had a status update";
  const parts = [
    `School SMIS Notice: ${studentName} has ${phrase}`,
    effectiveDate ? `effective ${effectiveDate}` : null,
    referenceNo ? `(Ref: ${referenceNo})` : null,
    summary ? `- ${summary}` : null,
  ].filter(Boolean);

  return sendSms({
    to,
    message: `${parts.join(" ")}. Contact the school office for details.`,
    category: "STUDENT_TRANSITION",
    metadata: { parentName, studentName, eventType, referenceNo },
  });
}

export async function sendAttendanceAbsenceSms({
  to,
  parentName,
  studentName,
  className,
  date,
  status,
}) {
  const statusPhrase = status === "LATE" ? "arrived late" : "was marked absent";
  const classText = className ? ` (${className})` : "";
  const message = `School SMIS Attendance: ${studentName}${classText} ${statusPhrase} on ${date}. Submit an excuse via the parent portal or contact the school office.`;
  return sendSms({
    to,
    message,
    category: "ATTENDANCE_ABSENCE",
    metadata: { parentName, studentName, date, status },
  });
}

export async function sendAttendanceAlertSms({
  to,
  recipientName,
  studentName,
  alertType,
  message,
  date,
}) {
  const text = `School SMIS Attendance Alert (${date}): ${message}`;
  return sendSms({
    to,
    message: text,
    category: "ATTENDANCE_ALERT",
    metadata: { recipientName, studentName, alertType, date },
  });
}

export async function sendTimetablePublishedSms({
  to,
  teacherName,
  termName,
  versionName,
  lessonCount,
}) {
  const countText =
    lessonCount != null ? ` (${lessonCount} weekly lessons assigned)` : "";
  const message = `School SMIS Timetable: "${versionName || termName}" has been published${countText}. Log in to view your schedule.`;
  return sendSms({
    to,
    message,
    category: "TIMETABLE_PUBLISHED",
    metadata: { teacherName, termName, versionName, lessonCount },
  });
}

export async function sendTimetableChangeSms({
  to,
  teacherName,
  versionName,
  summary,
}) {
  const message = `School SMIS Timetable Update (${versionName}): ${summary}. Check the portal for your latest schedule.`;
  return sendSms({
    to,
    message,
    category: "TIMETABLE_CHANGE",
    metadata: { teacherName, versionName },
  });
}

export async function sendSubstitutionAssignedSms({
  to,
  coverTeacherName,
  date,
  periodName,
  streamLabel,
  subjectName,
  roomName,
}) {
  const roomText = roomName ? ` in ${roomName}` : "";
  const message = `School SMIS Cover Assignment: Please cover ${streamLabel} ${subjectName} during ${periodName}${roomText} on ${date}.`;
  return sendSms({
    to,
    message,
    category: "TIMETABLE_SUBSTITUTION",
    metadata: { coverTeacherName, date, periodName, streamLabel, subjectName },
  });
}
