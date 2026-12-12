import express from "express";
import dotenv from "dotenv";
import mongoose from "mongoose";
import authRoutes from "./routes/authRoutes.js";
import cookieParser from "cookie-parser";
import collegeRoutes from "./routes/collegeRoutes.js";
import cloudinaryRoutes from "./routes/cloudinaryRoutes.js";
import resourceRoutes from "./routes/resourceRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import mentorRoutes from "./routes/mentorRoutes.js";
import communityRoutes from "./routes/communityRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT;

//middleware
app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/colleges", collegeRoutes);
app.use("/api/cloudinary", cloudinaryRoutes);
app.use("/api/resources", resourceRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/users", userRoutes);
app.use("/api/mentors", mentorRoutes);
app.use("/api/community", communityRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/mentorship", bookingRoutes);

//test API
app.get("/", (req, res) => {
    res.send("Welcome to GyanMitra API!");
});

//connect mongodb

mongoose.connect(process.env.MONGO_URI).then(()=>{
    console.log("MongoDB Connected Sucessfully");

    app.listen(PORT, () => {
        console.log(`GyanMitra server running on port ${PORT}`);
    });
}).catch((error)=>{
    console.error("MongoDB connection failed:",error.message);
});