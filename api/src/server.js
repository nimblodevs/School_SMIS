import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { createApp, logger } from './app.js';
import {
  activateMockDatabase,
  closeDatabase,
  getDatabase,
  isDatabaseMocked,
  summarizeDatabaseError,
} from './db/client.js';
import * as objectStorage from './shared/object-storage.js';
import { verifyEmailConnection } from './shared/email.js';
import { schools } from './db/schema.js';
import { VisitorsService } from './modules/visitors/visitors.service.js';
import { startAttendanceScheduler } from './modules/attendance/attendance.job.js';

const port = Number(process.env.PORT || 3000);
const host = '0.0.0.0';
const nodeEnv = process.env.NODE_ENV || 'development';
let server;
let shutdownPromise;
let shutdownFailure = false;
let visitorLifecycleTimer;
let attendanceSchedulerTimer;

async function shutdown(signal, fatalError = null) {
  if (fatalError) shutdownFailure = true;
  if (shutdownPromise) return shutdownPromise;

  shutdownPromise = (async () => {
    logger.info({ signal }, 'API shutdown started');
    if (visitorLifecycleTimer) {
      clearInterval(visitorLifecycleTimer);
      visitorLifecycleTimer = undefined;
    }
    if (attendanceSchedulerTimer) {
      clearInterval(attendanceSchedulerTimer);
      attendanceSchedulerTimer = undefined;
    }
    let failed = shutdownFailure;

    if (server) {
      try {
        if (!server.listening) {
          await new Promise((resolve) => {
            const onReady = () => {
              server.off('listening', onReady);
              server.off('error', onReady);
              resolve();
            };
            server.once('listening', onReady);
            server.once('error', onReady);
          });
        }
        if (server.listening) {
          await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
          });
        }
      } catch (error) {
        failed = true;
        logger.error({ err: error }, 'HTTP server shutdown failed');
      }
    }

    try {
      await closeDatabase();
    } catch (error) {
      failed = true;
      logger.error({ err: error }, 'Database shutdown failed');
    }

    process.exitCode = failed || shutdownFailure ? 1 : 0;
    logger.info('API shutdown complete');
  })();

  return shutdownPromise;
}

async function bootstrap() {
  try {
    try {
      const db = getDatabase();
      if (!isDatabaseMocked()) {
        await db.execute(sql`select 1`);
        logger.info({ nodeEnv }, 'Database connection established');
      }
    } catch (dbError) {
      await closeDatabase().catch(() => {});
      const reason = summarizeDatabaseError(dbError);
      activateMockDatabase(reason, { silent: true });
      const logMethod = nodeEnv === 'production' ? 'warn' : 'info';
      logger[logMethod](
        { nodeEnv, reason },
        'Database unreachable — continuing with in-memory Drizzle mock',
      );
    }
    if (shutdownPromise) return;

    const app = createApp();
    server = app.listen(port, host);
    await new Promise((resolve, reject) => {
      const onListening = () => {
        server.off('error', onError);
        resolve();
      };
      const onError = (error) => {
        server.off('listening', onListening);
        reject(error);
      };
      server.once('listening', onListening);
      server.once('error', onError);
    });
    if (shutdownPromise) return;
    logger.info({ port, host, nodeEnv }, 'School SMIS API listening');

    if (process.env.AWS_ENDPOINT_URL_S3 || process.env.NEON_OBJECT_STORAGE_ENDPOINT) {
      void objectStorage
        .verifyBucketConnection()
        .then((result) => {
          if (result?.skipped) {
            logger.info(
              { nodeEnv, reason: result.reason },
              'Object storage verification skipped',
            );
            return;
          }
          logger.info(
            { bucket: result?.bucket ?? result, nodeEnv },
            'Neon Object Storage bucket connected',
          );
        })
        .catch((error) =>
          logger.warn(
            {
              nodeEnv,
              code: error?.code || error?.name || 'STORAGE_UNREACHABLE',
            },
            'Neon Object Storage bucket connection skipped',
          ),
        );
    }

    void verifyEmailConnection();

    if (nodeEnv !== 'test' && !isDatabaseMocked()) {
      const runScheduledVisitorJobs = async () => {
        try {
          const schoolRows = await getDatabase().select({ id: schools.id }).from(schools);
          for (const school of schoolRows) {
            await VisitorsService.syncLifecycleJobs(school.id);
          }
        } catch (jobError) {
          logger.warn({ err: jobError?.message }, 'Visitor lifecycle sweep skipped');
        }
      };
      visitorLifecycleTimer = setInterval(runScheduledVisitorJobs, 15 * 60 * 1000);
      visitorLifecycleTimer.unref?.();
      attendanceSchedulerTimer = startAttendanceScheduler();
    }
  } catch (error) {
    logger.fatal({ err: error, nodeEnv }, 'Failed to start API server');
    await shutdown('startup failure', error);
  }
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception');
  void shutdown('uncaughtException', error);
});
process.on('unhandledRejection', (error) => {
  logger.fatal({ err: error }, 'Unhandled promise rejection');
  void shutdown('unhandledRejection', error);
});

void bootstrap();
