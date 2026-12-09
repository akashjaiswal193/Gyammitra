import express from "express";
import {
  registerUser,
  loginUser,
  getCurrentUser,
  updateCurrentUser,
  logoutUser,
} from "../controllers/authController.js";
import { 
    protectRoute 
} from "../middleware/authMiddleware.js";

import { uploadMyProfilePicture } from "../controllers/userController.js";
import profilePictureUpload from "../middleware/profilePictureUploadMiddleware.js";


const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", protectRoute, getCurrentUser);
router.patch("/me", protectRoute, updateCurrentUser);
router.post("/logout", logoutUser);
router.patch(
    "/me/profile-picture",
    protectRoute,
    profilePictureUpload,
    uploadMyProfilePicture
);

export default router;