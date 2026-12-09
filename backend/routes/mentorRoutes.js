
import express from "express";

import { protectRoute } from "../middleware/authMiddleware.js";
import { mentorOnly } from "../middleware/mentorMiddleware.js";

import {
    createMentorProfile,
    getMyMentorProfile,
    updateMyMentorProfile,
} from "../controllers/mentorController.js";

const router = express.Router();

// All routes require login and mentor role
router.use(protectRoute, mentorOnly);

router.post("/profile", createMentorProfile);
router.get("/profile/me", getMyMentorProfile);
router.patch("/profile/me", updateMyMentorProfile);

export default router;
