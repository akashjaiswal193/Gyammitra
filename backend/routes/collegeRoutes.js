import express from "express";
import { createCollege,
    getAllColleges,
    getCollegeById,
    joinCollege,
    getCollegeStudents,
} from "../controllers/collegeController.js";
import { protectRoute } from "../middleware/authMiddleware.js";
import { adminOnly } from "../middleware/adminMiddleware.js";

const router = express.Router();

router.post("/", protectRoute, adminOnly, createCollege);
router.get("/", getAllColleges);
router.get("/:id", getCollegeById);
router.post("/:id/join", protectRoute, joinCollege);
router.get("/:id/students", protectRoute, getCollegeStudents);

export default router;