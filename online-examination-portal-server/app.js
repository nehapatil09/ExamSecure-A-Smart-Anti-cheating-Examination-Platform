// Load environment variables
require('dotenv').config();
console.log("SERVER_EMAIL is:", process.env.SERVER_EMAIL);
console.log("MONGO_URI is:", process.env.MONGO_URI);

// Import dependencies
const express = require('express');
const mongoose = require('mongoose');
mongoose.set('strictQuery', false);
require('express-async-errors');
const cors = require('cors');

// Initialize express app
const app = express();

// Import custom modules
const connectDB = require('./db/connect');
const authRoute = require('./routes/auth');
const examRoute = require('./routes/exam');
const resultRoute = require('./routes/result');
const cheatingRoutes = require("./routes/cheatingRoutes");
const authMiddleware = require('./middleware/authentication');
const ErrorHandlerMiddleware = require('./middleware/error-handler');

// ✅ Configure CORS properly to allow frontend access
app.use(cors({
  origin: 'http://localhost:3000', // React app URL
  credentials: true,               // Allow cookies or headers if needed
}));

// ✅ Middleware
app.use(express.json());

// ✅ API Routes
app.use('/api/v1/auth', authRoute);
app.use('/api/v1/exam', authMiddleware, examRoute);
app.use('/api/v1/result', authMiddleware, resultRoute);
app.use("/api/cheating", cheatingRoutes);

// ✅ Error Handler Middleware
app.use(ErrorHandlerMiddleware);

// ✅ Start the server
const start = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is not defined in .env file");
    }

    await connectDB(process.env.MONGO_URI);
    app.listen(process.env.PORT || 5000, () => {
      console.log(`✅ Server started on port ${process.env.PORT || 5000}`);
    });
  } catch (error) {
    console.error("❌ Error starting the server:", error.message);
  }
};

start();
