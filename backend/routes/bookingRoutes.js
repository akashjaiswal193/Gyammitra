import express from "express";

import { protectRoute } from "../middleware/authMiddleware.js";

import {
    getAvailableGroupSessions,
    bookMentorshipSession,
    cancelMentorshipBooking,
    getMyMentorshipBookings,
} from "../controllers/bookingController.js";

const router = express.Router();

router.use(protectRoute);

// Discover upcoming sessions
router.get("/sessions", getAvailableGroupSessions);

// View my bookings
router.get("/my-bookings", getMyMentorshipBookings);

// Book a session
router.post("/sessions/:sessionId/book", bookMentorshipSession);

// Cancel a booking
router.delete(
    "/sessions/:sessionId/book",
    cancelMentorshipBooking
);

export default router;