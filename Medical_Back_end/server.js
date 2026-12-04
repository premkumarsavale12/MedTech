import app from './app.js';
import ConnectDb from './config/db.js';
import { startNotificationScheduler } from './utils/notificationScheduler.js';

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await ConnectDb();
    
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      startNotificationScheduler();
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};
startServer();