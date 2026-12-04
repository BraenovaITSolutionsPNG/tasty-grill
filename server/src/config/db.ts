import mongoose from 'mongoose';

export async function connectDb(): Promise<void> {
  mongoose.set('strictQuery', true);
  const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/tasty-grill';
  await mongoose.connect(uri);
  console.log(`[db] connected to ${uri}`);
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}