import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
    loginOtpEmailTemplate,
    emailVerificationEmailTemplate,
    parentActivationEmailTemplate,
    passwordResetEmailTemplate,
    temporaryCredentialsEmailTemplate,
} from './auth-email-templates.js';

let transporter;
let authenticationTransporter;
const reminderTransporters = new Map();

function getTransporter() {
    assertTemporaryCredentialsEmailConfigured();

    transporter ??= nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    });
    return transporter;
}

export function assertTemporaryCredentialsEmailConfigured() {
    if (!env.SMTP_HOST || !env.SMTP_PORT || !env.SMTP_USER || !env.SMTP_PASSWORD) {
        const error = new Error('SMTP configuration is incomplete');
        error.code = 'AUTH_EMAIL_NOT_CONFIGURED';
        throw error;
    }
}

function getAuthenticationEmailConfig() {
    const user = process.env.GMAIL_USER || process.env.SMTP_USER || env.SMTP_USER;
    return {
        host: process.env.GMAIL_HOST || process.env.SMTP_HOST || env.SMTP_HOST,
        port: process.env.SMTP_PORT || env.SMTP_PORT,
        user,
        password: process.env.GMAIL_PASSWORD || process.env.SMTP_PASSWORD || env.SMTP_PASSWORD,
        from:
            process.env.AUTH_EMAIL_FROM ||
            process.env.SMTP_FROM ||
            process.env.GMAIL_FROM ||
            env.SMTP_FROM ||
            env.GMAIL_FROM ||
            user,
    };
}

function getAuthenticationTransporter() {
    const { host, port, user, password } = getAuthenticationEmailConfig();
    if (!authenticationTransporter) {
        authenticationTransporter = nodemailer.createTransport({
            host,
            port: Number(port),
            secure: Number(port) === 465,
            auth: { user, pass: password },
        });
    }
    return authenticationTransporter;
}

export function assertAuthenticationEmailConfigured() {
    const { host, port, user, password, from } = getAuthenticationEmailConfig();
    if (!host || !port || !user || !password || !from) {
        const error = new Error(
            'Configure GMAIL_HOST, SMTP_PORT, GMAIL_USER, and GMAIL_PASSWORD (or the equivalent SMTP_* variables) to send authentication email.',
        );
        error.code = 'AUTH_EMAIL_NOT_CONFIGURED';
        throw error;
    }
}

function isPlaceholderEmailConfig({ host, user, password }) {
    const normalizedHost = String(host || '').toLowerCase();
    const normalizedUser = String(user || '').toLowerCase();
    const normalizedPassword = String(password || '').toLowerCase();
    if (
        normalizedHost.startsWith('example.') ||
        normalizedHost.endsWith('.local') ||
        normalizedHost.endsWith('.invalid') ||
        normalizedHost.endsWith('.test')
    ) {
        return true;
    }
    if (
        normalizedUser.endsWith('@example.com') ||
        normalizedUser.endsWith('@example.test') ||
        normalizedUser.endsWith('.local')
    ) {
        return true;
    }
    return (
        normalizedPassword.includes('placeholder') ||
        normalizedPassword.includes('changeme') ||
        normalizedPassword === 'app-password'
    );
}

export async function verifyEmailConnection() {
    const config = getAuthenticationEmailConfig();
    const { host, port } = config;
    try {
        assertAuthenticationEmailConfigured();
    } catch (error) {
        logger.info(
            { host, port, code: error.code },
            'Email verification skipped: SMTP/Gmail credentials not configured',
        );
        return false;
    }

    if (isPlaceholderEmailConfig(config)) {
        logger.info(
            { host, port },
            'Email verification skipped: placeholder SMTP/Gmail credentials configured',
        );
        return false;
    }

    try {
        const info = await getAuthenticationTransporter().verify();
        logger.info(
            { host, port, authenticated: info.authenticated },
            'Email connection established',
        );
        return true;
    } catch (error) {
        authenticationTransporter = undefined;
        const code =
            error?.code ||
            (error?.responseCode ? `SMTP_${error.responseCode}` : 'VERIFY_FAILED');
        logger.warn(
            { host, port, code },
            'Email connection unavailable — check SMTP/Gmail credentials before sending email',
        );
        return false;
    }
}

export async function sendAuthenticationCode({ email, fullName, code, purpose }) {
    assertAuthenticationEmailConfigured();
    const passwordReset = purpose === 'password_reset';
    const expiresInMinutes = passwordReset
        ? env.PASSWORD_RESET_OTP_MINUTES
        : env.LOGIN_OTP_MINUTES;
    const template = passwordReset
        ? passwordResetEmailTemplate
        : purpose === 'email_verification'
            ? emailVerificationEmailTemplate
            : loginOtpEmailTemplate;
    const action = passwordReset ? 'reset your password' : 'verify your email address';
    await getAuthenticationTransporter().sendMail({
        from: getAuthenticationEmailConfig().from,
        to: email,
        subject: passwordReset
            ? 'Reset your School SMIS password'
            : purpose === 'email_verification'
                ? 'Verify your School SMIS email'
                : 'Your School SMIS login code',
        text: `Hello ${fullName},\n\nUse this code to ${action}: ${code}\n\nThis code expires in ${expiresInMinutes} minutes. If you did not request this, you can ignore this message.`,
        html: template({ otp: code, expiresInMinutes }),
    });
}

export async function sendPasswordResetOtp({ to, otp }) {
    await getTransporter().sendMail({
        from: env.SMTP_FROM || env.SMTP_USER,
        to,
        subject: 'School SMIS password reset code',
        text: `Your password reset code is ${otp}. It expires in ${env.PASSWORD_RESET_OTP_MINUTES} minutes.`,
        html: passwordResetEmailTemplate({ otp, expiresInMinutes: env.PASSWORD_RESET_OTP_MINUTES }),
    });
}

export async function sendLoginOtp({ to, otp }) {
    await getTransporter().sendMail({
        from: env.SMTP_FROM || env.SMTP_USER,
        to,
        subject: 'Your School SMIS login verification code',
        text: `Your School SMIS login verification code is ${otp}. It expires in ${env.LOGIN_OTP_MINUTES} minutes.`,
        html: loginOtpEmailTemplate({ otp, expiresInMinutes: env.LOGIN_OTP_MINUTES }),
    });
}

export async function sendTemporaryCredentials({ to, firstName, role, temporaryPassword }) {
    assertTemporaryCredentialsEmailConfigured();
    await getTransporter().sendMail({
        from: env.SMTP_FROM || env.SMTP_USER,
        to,
        subject: 'Your School SMIS account credentials',
        text: `Hello ${firstName},\n\nYour ${role.toLowerCase()} School SMIS account has been created.\n\nEmail: ${to}\nTemporary password: ${temporaryPassword}\n\nYou must change this password immediately after your first login.`,
        html: temporaryCredentialsEmailTemplate({ firstName, role, email: to, temporaryPassword }),
    });
}

export async function sendParentActivationInvite({ to, firstName, token }) {
    await getTransporter().sendMail({
        from: env.SMTP_FROM || env.SMTP_USER,
        to,
        subject: 'Activate your School SMIS parent account',
        text: `Hello ${firstName},\n\nUse this activation token to activate your parent account: ${token}\n\nThis token expires in 48 hours.`,
        html: parentActivationEmailTemplate({ firstName, token }),
    });
}

export async function sendPayslipEmail({ to, employeeName, month, downloadUrl }) {
    await getTransporter().sendMail({
        from: env.SMTP_FROM || env.SMTP_USER,
        to,
        subject: `School SMIS payslip for ${month}`,
        text: `Hello ${employeeName},\n\nYour payslip for ${month} is ready. Download it using this private link, which expires soon:\n${downloadUrl}`,
    });
}

function reminderMailConfig(provider) {
    if (provider === 'GMAIL') {
        const genericIsGmail = /gmail|google/i.test(env.SMTP_HOST || '');
        const user = env.GMAIL_USER || (genericIsGmail ? env.SMTP_USER : undefined);
        const password = env.GMAIL_PASSWORD || (genericIsGmail ? env.SMTP_PASSWORD : undefined);
        return {
            host: env.GMAIL_HOST || (genericIsGmail ? env.SMTP_HOST : 'smtp.gmail.com'),
            port: env.GMAIL_PORT || (genericIsGmail ? env.SMTP_PORT : 465),
            user,
            password,
            from: env.GMAIL_FROM || user,
        };
    }

    if (provider === 'OUTLOOK') {
        return {
            host: env.OUTLOOK_HOST || 'smtp-mail.outlook.com',
            port: env.OUTLOOK_PORT || 587,
            user: env.OUTLOOK_USER,
            password: env.OUTLOOK_PASSWORD,
            from: env.OUTLOOK_FROM || env.OUTLOOK_USER,
        };
    }

    throw new Error('Unsupported reminder email provider');
}

export function getConfiguredReminderProviders() {
    return ['GMAIL', 'OUTLOOK'].map((provider) => {
        const config = reminderMailConfig(provider);
        return { provider, connected: Boolean(config.user && config.password) };
    });
}

export async function sendFeeReminder({ provider, to, subject, text }) {
    const config = reminderMailConfig(provider);
    if (!config.user || !config.password) {
        throw new Error(`${provider} email is not configured for this server`);
    }

    let providerTransporter = reminderTransporters.get(provider);
    if (!providerTransporter) {
        providerTransporter = nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.port === 465,
            auth: { user: config.user, pass: config.password },
        });
        reminderTransporters.set(provider, providerTransporter);
    }

    return providerTransporter.sendMail({ from: config.from, to, subject, text });
}

export async function sendActivityEventNoticeEmail({
    to,
    recipientName,
    activityName,
    eventTitle,
    eventType,
    eventDate,
    venue,
    opponentOrHost,
    notes,
}) {
    const config = getAuthenticationEmailConfig();
    if (!config.host || !config.port || !config.user || !config.password || !config.from || isPlaceholderEmailConfig(config)) {
        logger.info(
            { to, eventTitle, eventType },
            'Co-curricular event notice email skipped: SMTP not configured or placeholder',
        );
        return { delivered: false, skipped: true };
    }

    const isTrip = eventType === 'TRIP';
    const subject = isTrip
        ? `Trip notice & consent request: ${eventTitle} (${activityName})`
        : `Co-curricular event notice: ${eventTitle} (${activityName})`;
    const lines = [
        `Hello ${recipientName || 'Parent / Guardian'},`,
        '',
        `This is a notice regarding an upcoming ${String(eventType || 'event').toLowerCase()} for ${activityName}:`,
        `Event: ${eventTitle}`,
        `Date: ${eventDate}`,
        `Venue: ${venue}`,
        opponentOrHost ? `Opponent / Host: ${opponentOrHost}` : null,
        isTrip ? 'Guardian consent is required for learners participating in this trip.' : null,
        notes ? `Notes: ${notes}` : null,
    ].filter(Boolean);

    try {
        await getAuthenticationTransporter().sendMail({
            from: config.from,
            to,
            subject,
            text: lines.join('\n'),
        });
        return { delivered: true, skipped: false };
    } catch (error) {
        logger.warn(
            { err: error?.message, to, eventTitle },
            'Co-curricular event notice email delivery failed',
        );
        return { delivered: false, skipped: false, error: error?.message };
    }
}

async function sendOptionalNoticeEmail({ to, subject, text, context }) {
    if (!to) {
        return { delivered: false, skipped: true, reason: 'No recipient email' };
    }
    const config = getAuthenticationEmailConfig();
    if (!config.host || !config.port || !config.user || !config.password || !config.from || isPlaceholderEmailConfig(config)) {
        logger.info(
            { to, subject, ...context },
            'Notification email skipped: SMTP not configured or placeholder',
        );
        return { delivered: false, skipped: true };
    }

    try {
        await getAuthenticationTransporter().sendMail({
            from: config.from,
            to,
            subject,
            text,
        });
        return { delivered: true, skipped: false };
    } catch (error) {
        logger.warn(
            { err: error?.message, to, subject, ...context },
            'Notification email delivery failed',
        );
        return { delivered: false, skipped: false, error: error?.message };
    }
}

export async function sendVisitorArrivalHostEmail({
    to,
    hostName,
    visitorName,
    purposeLabel,
    company,
    badgeNumber,
    checkInAt,
}) {
    const lines = [
        `Hello ${hostName || 'Staff Member'},`,
        '',
        `Your visitor has checked in at reception:`,
        `Visitor: ${visitorName}`,
        company ? `Organisation: ${company}` : null,
        `Purpose: ${purposeLabel || 'Visit'}`,
        badgeNumber ? `Badge Number: ${badgeNumber}` : null,
        checkInAt ? `Check-in Time: ${new Date(checkInAt).toISOString()}` : null,
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `Visitor arrival: ${visitorName}${badgeNumber ? ` (Badge ${badgeNumber})` : ''}`,
        text: lines.join('\n'),
        context: { type: 'visitor_arrival', visitorName, badgeNumber },
    });
}

export async function sendBlacklistAttemptAlertEmail({
    to,
    adminName,
    visitorName,
    idNumberMasked,
    reason,
    attemptedByName,
    attemptedAt,
}) {
    const lines = [
        `Hello ${adminName || 'Administrator'},`,
        '',
        'SECURITY ALERT: A watchlisted / blacklisted visitor attempted to check in.',
        `Visitor: ${visitorName}`,
        idNumberMasked ? `ID Number: ${idNumberMasked}` : null,
        `Watchlist Reason: ${reason || 'Flagged on school watchlist'}`,
        attemptedByName ? `Gate Staff: ${attemptedByName}` : null,
        attemptedAt ? `Time: ${new Date(attemptedAt).toISOString()}` : null,
        '',
        'Check-in was automatically blocked.',
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `Security alert: Blocked check-in attempt (${visitorName})`,
        text: lines.join('\n'),
        context: { type: 'visitor_blacklist_alert', visitorName },
    });
}

export async function sendStudentPickupNotificationEmail({
    to,
    parentName,
    studentName,
    pickedUpByName,
    pickedUpByRelation,
    reason,
    verifiedAgainst,
    releasedAt,
}) {
    const lines = [
        `Hello ${parentName || 'Parent / Guardian'},`,
        '',
        `This is to notify you that ${studentName} has been released early from school.`,
        `Collected by: ${pickedUpByName} (${pickedUpByRelation})`,
        `Reason: ${String(reason || 'OTHER').replaceAll('_', ' ')}`,
        `Verification: ${verifiedAgainst === 'ONE_TIME_AUTHORIZATION' ? 'Staff one-time authorization' : 'Authorized guardian list'}`,
        releasedAt ? `Release Time: ${new Date(releasedAt).toISOString()}` : null,
        '',
        'If you did not authorize this collection, please contact the school office immediately.',
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `Student pickup notice: ${studentName}`,
        text: lines.join('\n'),
        context: { type: 'student_pickup', studentName, pickedUpByName },
    });
}

export async function sendStudentTransitionNoticeEmail({
    to,
    parentName,
    studentName,
    eventType,
    summary,
    effectiveDate,
    referenceNo,
}) {
    const labelMap = {
        GRADUATION: 'Graduation confirmation',
        TRANSFER_OUT: 'Student transfer notice',
        SUSPENSION: 'Student suspension notice',
        EXPULSION: 'Student expulsion notice',
        WITHDRAWAL: 'Student withdrawal notice',
        REINSTATEMENT: 'Student reinstatement notice',
        RE_ADMISSION: 'Student re-admission notice',
    };
    const title = labelMap[eventType] || 'Student status update';
    const lines = [
        `Hello ${parentName || 'Parent / Guardian'},`,
        '',
        `This is an official school notice regarding ${studentName}:`,
        `Event: ${title}`,
        effectiveDate ? `Effective Date: ${effectiveDate}` : null,
        referenceNo ? `Reference No: ${referenceNo}` : null,
        summary ? `Details: ${summary}` : null,
        '',
        'Please contact the school administration office if you need any further information.',
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `${title}: ${studentName}`,
        text: lines.join('\n'),
        context: { type: 'student_transition', eventType, studentName },
    });
}

export async function sendAttendanceAbsenceEmail({
    to,
    parentName,
    studentName,
    className,
    date,
    status,
}) {
    const statusText = status === 'LATE' ? 'arrived late' : 'was marked absent';
    const lines = [
        `Hello ${parentName || 'Parent / Guardian'},`,
        '',
        `Attendance notification for ${studentName}${className ? ` (${className})` : ''}:`,
        `Date: ${date}`,
        `Status: ${studentName} ${statusText} during roll call.`,
        '',
        'If you already submitted an absence excuse or have updates, please check the parent portal or contact the school office.',
    ];

    return sendOptionalNoticeEmail({
        to,
        subject: `Attendance update: ${studentName} (${date})`,
        text: lines.join('\n'),
        context: { type: 'attendance_absence', studentName, date, status },
    });
}

export async function sendAttendanceAlertEmail({
    to,
    recipientName,
    studentName,
    alertType,
    message,
    date,
}) {
    const lines = [
        `Hello ${recipientName || 'Parent / Guardian'},`,
        '',
        `Attendance follow-up alert (${String(alertType || '').replaceAll('_', ' ')}):`,
        studentName ? `Learner: ${studentName}` : null,
        `Date: ${date}`,
        `Details: ${message}`,
        '',
        'Please coordinate with the class teacher or school administration for follow-up.',
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `Attendance alert${studentName ? `: ${studentName}` : ''}`,
        text: lines.join('\n'),
        context: { type: 'attendance_alert', alertType, studentName, date },
    });
}

export async function sendTimetablePublishedEmail({
    to,
    teacherName,
    termName,
    versionName,
    lessonCount,
}) {
    const lines = [
        `Hello ${teacherName || 'Teacher'},`,
        '',
        `A timetable has been published for ${termName || 'the current term'}:`,
        `Timetable: ${versionName || 'Published Timetable'}`,
        lessonCount != null ? `Your weekly scheduled lessons: ${lessonCount}` : null,
        '',
        'Log in to School SMIS to view your full class, room, and period schedule.',
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `Timetable published: ${versionName || termName || 'New Schedule'}`,
        text: lines.join('\n'),
        context: { type: 'timetable_published', termName, versionName },
    });
}

export async function sendTimetableChangeEmail({
    to,
    teacherName,
    versionName,
    summary,
    reason,
}) {
    const lines = [
        `Hello ${teacherName || 'Teacher'},`,
        '',
        `A published timetable update has been recorded (${versionName || 'Current Timetable'}):`,
        `Change: ${summary}`,
        reason ? `Reason: ${reason}` : null,
        '',
        'Please check School SMIS for your updated teaching schedule.',
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `Timetable update: ${versionName || 'Schedule Change'}`,
        text: lines.join('\n'),
        context: { type: 'timetable_change', versionName },
    });
}

export async function sendSubstitutionAssignedEmail({
    to,
    coverTeacherName,
    absentTeacherName,
    date,
    periodName,
    timeRange,
    streamLabel,
    subjectName,
    roomName,
    reason,
}) {
    const lines = [
        `Hello ${coverTeacherName || 'Teacher'},`,
        '',
        `You have been assigned to cover a lesson on ${date}:`,
        `Class: ${streamLabel}`,
        `Subject: ${subjectName}`,
        `Period: ${periodName}${timeRange ? ` (${timeRange})` : ''}`,
        roomName ? `Room: ${roomName}` : null,
        absentTeacherName ? `Covering for: ${absentTeacherName}` : null,
        reason ? `Notes: ${reason}` : null,
        '',
        'Please check the Timetable Substitutions tab in School SMIS for full details.',
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `Lesson cover assigned: ${streamLabel} · ${subjectName} (${date})`,
        text: lines.join('\n'),
        context: { type: 'timetable_substitution', date, streamLabel, subjectName },
    });
}

export async function sendStaffLeaveDecisionEmail({
    to,
    staffName,
    leaveTypeName,
    startDate,
    endDate,
    daysRequested,
    decision,
    stage,
    note,
}) {
    const label =
        decision === 'APPROVED'
            ? stage === 'PENDING_ADMIN'
                ? 'HOD Recommended (Pending Admin Approval)'
                : 'Approved'
            : decision === 'REJECTED'
              ? 'Rejected'
              : 'Submitted';
    const lines = [
        `Hello ${staffName || 'Colleague'},`,
        '',
        `Your ${leaveTypeName || 'leave'} request update: ${label}.`,
        `Dates: ${startDate} to ${endDate} (${daysRequested} day(s))`,
        note ? `Reviewer note: ${note}` : null,
        '',
        'Log in to School SMIS Staff Self-Service for full leave balance and cover details.',
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `Leave request ${label}: ${leaveTypeName || 'Leave'} (${startDate})`,
        text: lines.join('\n'),
        context: { type: 'staff_leave_decision', decision, startDate, endDate },
    });
}

export async function sendStaffRoleAssignmentEmail({
    to,
    staffName,
    roleLabel,
    academicYearName,
    scopeLabel,
}) {
    const lines = [
        `Hello ${staffName || 'Colleague'},`,
        '',
        `You have been assigned a school responsibility for ${academicYearName || 'the academic year'}:`,
        `Role: ${roleLabel}`,
        scopeLabel ? `Assignment: ${scopeLabel}` : null,
        '',
        'Sign in to School SMIS to review your responsibilities.',
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `Staff role assignment: ${roleLabel}`,
        text: lines.join('\n'),
        context: { type: 'staff_role_assignment', roleLabel },
    });
}

export async function sendStaffHrAlertEmail({
    to,
    recipientName,
    alertTitle,
    summary,
}) {
    const lines = [
        `Hello ${recipientName || 'Administrator'},`,
        '',
        `HR Compliance Alert: ${alertTitle}`,
        summary ? `Details: ${summary}` : null,
        '',
        'Open the Staff & HR Alerts tab in School SMIS to take action.',
    ].filter(Boolean);

    return sendOptionalNoticeEmail({
        to,
        subject: `HR Alert: ${alertTitle}`,
        text: lines.join('\n'),
        context: { type: 'staff_hr_alert', alertTitle },
    });
}

