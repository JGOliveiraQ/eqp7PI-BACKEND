import mongoose from "mongoose";

export const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) throw new Error("MONGO_URI ou MONGODB_URI deve ser configurada.");
  return mongoose.connect(mongoUri);
};

