import express from "express";
import { getPublicUserProfile } from "../controllers/userController.js";

const router = express.Router();

router.get("/:id", getPublicUserProfile);

export default router;