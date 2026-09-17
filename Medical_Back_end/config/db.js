import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const ConnectDb = async () => {
  try {
    const mongoUri =
      process.env.MONGO_URI ||
      'mongodb+srv://premsavale112:prem@cluster0.5vvteao.mongodb.net/medical?appName=Cluster0';

    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log('MongoDB Atlas connected successfully');
  } catch (error) {
    console.error('MongoDB Atlas connection failed:', error.message);
  }
};

export default ConnectDb;