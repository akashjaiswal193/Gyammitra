import express from "express";

import {
  uploadVideo,
  uploadPDF,
  getCollegeResources,
  getResourceById,
  updateResource,
  deleteResource,
  approveResource,
  rejectResource,
  toggleResourceBookmark,
  getMyBookmarkedResources,
  rateResource,
} from "../controllers/resourceController.js";

import { protectRoute } from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";
import uploadPdf from "../middleware/pdfUploadMiddleware.js";

const router = express.Router();

router.get("/", protectRoute, getCollegeResources);

router.get("/:id", protectRoute, getResourceById);

router.patch("/:id", protectRoute, updateResource);

router.delete("/:id", protectRoute, deleteResource);

router.patch("/:id/approve", protectRoute, approveResource);

router.patch("/:id/reject", protectRoute, rejectResource);

// Video upload
router.post(
  "/video",
  protectRoute,
  upload.single("video"),
  uploadVideo
);

// PDF upload
router.post(
  "/pdf",
  protectRoute,
  uploadPdf.single("pdf"),
  uploadPDF
);


// Phase 9: Bookmarks
router.get(
    "/bookmarks/me",
    protectRoute,
    getMyBookmarkedResources
);

router.post(
    "/:id/bookmark",
    protectRoute,
    toggleResourceBookmark
);

// Phase 9: Ratings and feedback
router.post(
    "/:id/ratings",
    protectRoute,
    rateResource
);

export default router;