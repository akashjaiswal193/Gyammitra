
import express from "express";
import cloudinary from "../config/cloudinary.js";

const router = express.Router();

// Test Cloudinary connection
router.get("/test", async (req, res) => {
  try {
    const result = await cloudinary.api.ping();

    return res.status(200).json({
      success: true,
      message: "Cloudinary connected successfully",
      status: result.status,
    });
  } catch (error) {
    console.error("Cloudinary Connection Error:", error);

    return res.status(500).json({
      success: false,
      message: "Cloudinary connection failed",
    });
  }
});

export default router;
