import express from "express";

import { protectRoute } from "../middleware/authMiddleware.js";

import {
    askAcademicQuestion,
    summarizeAcademicContent,
    generateStudyNotes,
    createConversation,
    sendConversationMessage,
    getMyConversations,
    getConversationById,
    deleteConversation,
} from "../controllers/aiController.js";


import {
    findMentorMatches,
} from "../controllers/mentorMatchingController.js";

const router = express.Router();

// All AI routes require authentication
router.use(protectRoute);

// Existing AI features
router.post("/ask", askAcademicQuestion);
router.post("/summarize", summarizeAcademicContent);
router.post("/study-notes", generateStudyNotes);

// Phase 10.6: Conversation history
router.post("/conversations", createConversation);
router.get("/conversations", getMyConversations);

router.post(
    "/conversations/:conversationId/messages",
    sendConversationMessage
);

router.get(
    "/conversations/:conversationId",
    getConversationById
);

router.delete(
    "/conversations/:conversationId",
    deleteConversation
);

// Phase 11: AI-Based Mentor Matching
router.post(
    "/mentor-match",
    findMentorMatches
);

export default router;
