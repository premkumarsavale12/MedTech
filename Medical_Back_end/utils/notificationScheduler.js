import { runDailyNotificationChecks } from '../services/notificationService.js';

const runWithLogging = async () => {
  try {
    const insertedCount = await runDailyNotificationChecks();
    console.log(`Daily notification check completed (${insertedCount} alerts created)`);
  } catch (error) {
    console.error('Daily notification check failed:', error);
  }
};

export const startNotificationScheduler = () => {
  const now = new Date();
  const nextRun = new Date(now);
  nextRun.setHours(8, 0, 0, 0);
  if (nextRun <= now) nextRun.setDate(nextRun.getDate() + 1);

  const initialTimer = setTimeout(() => {
    void runWithLogging();
    const dailyTimer = setInterval(() => void runWithLogging(), 24 * 60 * 60 * 1000);
    dailyTimer.unref?.();
  }, nextRun.getTime() - now.getTime());
  initialTimer.unref?.();
};
