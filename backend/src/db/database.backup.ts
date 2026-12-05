import mongoose from 'mongoose';

export async function connectDB(): Promise<void> {
  try {
    const mongoURI = process.env.MONGODB_URI;

    if (!mongoURI) {
      throw new Error('MONGODB_URI is missing in .env');
    }

    await mongoose.connect(mongoURI);

    console.log('MongoDB Atlas Connected Successfully!');
  } catch (error) {
    console.error('MongoDB Connection Failed:', error);
    process.exit(1);
  }
}