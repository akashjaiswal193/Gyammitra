import express from "express";
import { protectRoute } from "../middleware/authMiddleware.js";
import { 
    getAllUsers,
    getUserById,
    updateUserRole,
    updateUserStatus,
    getAllCollegesAdmin,
    updateCollegeVerification,
    updateCollegeStatus,
 } from "../controllers/adminController.js";

const router = express.Router();

router.get("/users", protectRoute, getAllUsers);
router.get("/users/:id", protectRoute, getUserById);
router.patch("/users/:id/role", protectRoute, updateUserRole);
router.patch("/users/:id/status", protectRoute, updateUserStatus);
router.get("/colleges", protectRoute, getAllCollegesAdmin);
router.patch(
  "/colleges/:id/verification",
  protectRoute,
  updateCollegeVerification
);
router.patch(
  "/colleges/:id/status",
  protectRoute,
  updateCollegeStatus
);

export default router;