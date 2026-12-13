import 'dotenv/config';
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);

export const connectDB = async () => {
  try {
    await client.connect();

    console.log("MongoDB connected successfully");

    return client.db(process.env.DB_NAME);
  } catch (error) {
    console.error("MongoDB connection failed:", error);
    throw error;
  }
};