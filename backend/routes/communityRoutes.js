import express from "express";

import { protectRoute } from "../middleware/authMiddleware.js";

import {
    createCommunityPost,
    getCollegePosts,
    getCommunityPostById,
    updateCommunityPost,
    deleteCommunityPost,
    addComment,
    togglePostLike,
} from "../controllers/communityControllers.js";

const router = express.Router();

// Every community API requires authentication
router.use(protectRoute);

// Community post APIs
router.post(
    "/colleges/:collegeId/posts",
    createCommunityPost
);

router.get(
    "/colleges/:collegeId/posts",
    getCollegePosts
);

router.get(
    "/posts/:postId",
    getCommunityPostById
);

router.patch(
    "/posts/:postId",
    updateCommunityPost
);

router.delete(
    "/posts/:postId",
    deleteCommunityPost
);

// Comments
router.post(
    "/posts/:postId/comments",
    addComment
);

// Like / unlike
router.post(
    "/posts/:postId/like",
    togglePostLike
);

export default router;
