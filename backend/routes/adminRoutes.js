import express from "express";
import { protectRoute } from "../middleware/authMiddleware.js";
import { adminOnly } from "../middleware/adminMiddleware.js";
import { 
    getAllUsers,
    getUserById,
    updateUserRole,
    updateUserStatus,
    getAllCollegesAdmin,
    updateCollegeVerification,
    updateCollegeStatus,
    getMentorProfilesForVerification,
    updateMentorVerificationStatus,
 } from "../controllers/adminController.js";

const router = express.Router();


router.get("/users", protectRoute, adminOnly, getAllUsers);
router.get("/users/:id", protectRoute, adminOnly, getUserById);

router.patch("/users/:id/role", protectRoute, adminOnly, updateUserRole);
router.patch("/users/:id/status", protectRoute, adminOnly, updateUserStatus);

router.get("/colleges", protectRoute, adminOnly, getAllCollegesAdmin);

router.patch(
    "/colleges/:id/verification",
    protectRoute,
    adminOnly,
    updateCollegeVerification
);

router.patch(
    "/colleges/:id/status",
    protectRoute,
    adminOnly,
    updateCollegeStatus
);

router.get(
    "/mentors",
    protectRoute,
    adminOnly,
    getMentorProfilesForVerification
);

router.patch(
    "/mentors/:id/verification",
    protectRoute,
    adminOnly,
    updateMentorVerificationStatus
);

export default router;