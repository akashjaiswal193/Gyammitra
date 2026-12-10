import express from "express";

import { protectRoute } from "../middleware/authMiddleware.js";
import { mentorOnly } from "../middleware/mentorMiddleware.js";

import {
    createMentorProfile,
    getMyMentorProfile,
    updateMyMentorProfile,
} from "../controllers/mentorController.js";

import {
    getMentorDashboard,
    createMentorshipSession,
    getMyMentorshipSessions,
    updateMentorshipSession,
    cancelMentorshipSession,
    completeMentorshipSession,
    addSessionParticipant,
    updateSessionParticipant,
    removeSessionParticipant,
    getMentorActivity,
} from "../controllers/mentorManagementController.js";

const router = express.Router();

// Authentication and mentor authorization
router.use(protectRoute, mentorOnly);

// Existing Phase 7: Mentor profile APIs
router.post("/profile", createMentorProfile);
router.get("/profile/me", getMyMentorProfile);
router.patch("/profile/me", updateMyMentorProfile);

// Phase 12: Mentor dashboard
router.get("/dashboard", getMentorDashboard);

// Phase 12: Mentorship session management
router.post("/sessions", createMentorshipSession);
router.get("/sessions", getMyMentorshipSessions);
router.patch("/sessions/:sessionId", updateMentorshipSession);
router.patch("/sessions/:sessionId/cancel", cancelMentorshipSession);
router.patch("/sessions/:sessionId/complete", completeMentorshipSession);

// Phase 12: Student participation management
router.post("/sessions/:sessionId/participants", addSessionParticipant);

router.patch(
    "/sessions/:sessionId/participants/:studentId",
    updateSessionParticipant
);

router.delete(
    "/sessions/:sessionId/participants/:studentId",
    removeSessionParticipant
);

// Phase 12: Mentor activity
router.get("/activity", getMentorActivity);

export default router;
