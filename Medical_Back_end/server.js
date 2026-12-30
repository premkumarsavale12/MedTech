import app from './app.js';
import ConnectDb from './config/db.js';
import { startNotificationScheduler } from './utils/notificationScheduler.js';

const PORT = process.env.PORT || 5000;

const validateEnvironment = () => {
  const missing = ['MONGO_URI', 'JWT_SECRET']
    .filter((name) => !process.env[name]?.trim());

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters');
  }
};

const startServer = async () => {
  try {
    validateEnvironment();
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