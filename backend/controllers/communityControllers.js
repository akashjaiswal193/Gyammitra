
import mongoose from "mongoose";
import CommunityPost from "../models/CommunityPost.js";
import College from "../models/College.js";

const allowedCategories = [
    "discussion",
    "question",
    "announcement",
    "resource",
    "event",
];

const allowedPostFields = [
    "title",
    "content",
    "category",
    "tags",
];

// Check whether the user belongs to the requested active college
const checkCollegeMembership = async (user, collegeId) => {
    if (!mongoose.isValidObjectId(collegeId)) {
        return {
            status: 400,
            message: "Invalid college ID",
        };
    }

    if (!user.collegeId) {
        return {
            status: 403,
            message: "Join a college before accessing its community",
        };
    }

    if (user.collegeId.toString() !== collegeId.toString()) {
        return {
            status: 403,
            message: "You can only access your own college community",
        };
    }

    const college = await College.findOne({
        _id: collegeId,
        isActive: true,
    }).select("_id name");

    if (!college) {
        return {
            status: 404,
            message: "College not found or inactive",
        };
    }

    return { college };
};

// Validate post fields
const validatePostFields = (body, isCreate = false) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return {
            error: "Invalid request body",
        };
    }

    const invalidFields = Object.keys(body).filter(
        (field) => !allowedPostFields.includes(field)
    );

    if (invalidFields.length > 0) {
        return {
            error: `These fields cannot be updated: ${invalidFields.join(", ")}`,
        };
    }

    const updates = {};

    if (isCreate && (!body.title || !body.content)) {
        return {
            error: "Title and content are required",
        };
    }

    if (body.title !== undefined) {
        if (
            typeof body.title !== "string" ||
            body.title.trim().length < 3 ||
            body.title.trim().length > 150
        ) {
            return {
                error: "Title must contain 3 to 150 characters",
            };
        }

        updates.title = body.title.trim();
    }

    if (body.content !== undefined) {
        if (
            typeof body.content !== "string" ||
            !body.content.trim() ||
            body.content.trim().length > 5000
        ) {
            return {
                error: "Content must contain 1 to 5000 characters",
            };
        }

        updates.content = body.content.trim();
    }

    if (body.category !== undefined) {
        if (!allowedCategories.includes(body.category)) {
            return {
                error: "Invalid post category",
            };
        }

        updates.category = body.category;
    } else if (isCreate) {
        updates.category = "discussion";
    }

    if (body.tags !== undefined) {
        if (
            !Array.isArray(body.tags) ||
            body.tags.length > 10 ||
            !body.tags.every(
                (tag) =>
                    typeof tag === "string" &&
                    tag.trim().length > 0 &&
                    tag.trim().length <= 30
            )
        ) {
            return {
                error: "Tags must be an array of up to 10 non-empty strings (maximum 30 characters each)",
            };
        }

        updates.tags = [
            ...new Set(body.tags.map((tag) => tag.trim())),
        ];
    } else if (isCreate) {
        updates.tags = [];
    }

    return { updates };
};

// Remove internal likes array and calculate the current user's like status
const formatPost = (post, currentUserId) => {
    const data =
        typeof post.toObject === "function"
            ? post.toObject()
            : post;

    const {
        likes = [],
        __v,
        ...publicPost
    } = data;

    return {
        ...publicPost,
        likesCount: likes.length,
        commentsCount: publicPost.comments?.length || 0,
        isLiked: likes.some(
            (id) => id.toString() === currentUserId.toString()
        ),
    };
};

// Populate safe user information
const populatePost = async (post) => {
    await post.populate([
        {
            path: "author",
            select: "name profilePicture.url",
        },
        {
            path: "comments.user",
            select: "name profilePicture.url",
        },
    ]);

    return post;
};

// CREATE COMMUNITY POST
export const createCommunityPost = async (req, res) => {
    try {
        const { collegeId } = req.params;

        const access = await checkCollegeMembership(
            req.user,
            collegeId
        );

        if (access.status) {
            return res.status(access.status).json({
                success: false,
                message: access.message,
            });
        }

        const validation = validatePostFields(req.body, true);

        if (validation.error) {
            return res.status(400).json({
                success: false,
                message: validation.error,
            });
        }

        const post = await CommunityPost.create({
            ...validation.updates,
            college: access.college._id,
            author: req.user._id,
        });

        await populatePost(post);

        return res.status(201).json({
            success: true,
            message: "Community post created successfully",
            post: formatPost(post, req.user._id),
        });

    } catch (error) {
        console.error("Create Community Post Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create community post",
        });
    }
};

// GET ALL POSTS FOR A COLLEGE
export const getCollegePosts = async (req, res) => {
    try {
        const { collegeId } = req.params;

        const access = await checkCollegeMembership(
            req.user,
            collegeId
        );

        if (access.status) {
            return res.status(access.status).json({
                success: false,
                message: access.message,
            });
        }

        const page = Math.max(
            1,
            parseInt(req.query.page, 10) || 1
        );

        const limit = Math.min(
            50,
            Math.max(1, parseInt(req.query.limit, 10) || 10)
        );

        const filter = {
            college: access.college._id,
            isDeleted: false,
        };

        if (req.query.category) {
            if (!allowedCategories.includes(req.query.category)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid post category",
                });
            }

            filter.category = req.query.category;
        }

        if (req.query.tag) {
            filter.tags = req.query.tag.trim();
        }

        const skip = (page - 1) * limit;

        const [posts, totalPosts] = await Promise.all([
            CommunityPost.find(filter)
                .populate("author", "name profilePicture.url")
                .populate(
                    "comments.user",
                    "name profilePicture.url"
                )
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            CommunityPost.countDocuments(filter),
        ]);

        return res.status(200).json({
            success: true,
            college: access.college.name,
            totalPosts,
            currentPage: page,
            totalPages: Math.ceil(totalPosts / limit),
            posts: posts.map((post) =>
                formatPost(post, req.user._id)
            ),
        });

    } catch (error) {
        console.error("Get Community Posts Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch community posts",
        });
    }
};

// GET SINGLE COMMUNITY POST
export const getCommunityPostById = async (req, res) => {
    try {
        const { postId } = req.params;

        if (!mongoose.isValidObjectId(postId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid post ID",
            });
        }

        const post = await CommunityPost.findOne({
            _id: postId,
            isDeleted: false,
        });

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found",
            });
        }

        const access = await checkCollegeMembership(
            req.user,
            post.college
        );

        if (access.status) {
            return res.status(access.status).json({
                success: false,
                message: access.message,
            });
        }

        await populatePost(post);

        return res.status(200).json({
            success: true,
            post: formatPost(post, req.user._id),
        });

    } catch (error) {
        console.error("Get Community Post Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch community post",
        });
    }
};

// UPDATE OWN COMMUNITY POST
export const updateCommunityPost = async (req, res) => {
    try {
        const { postId } = req.params;

        if (!mongoose.isValidObjectId(postId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid post ID",
            });
        }

        const validation = validatePostFields(req.body);

        if (validation.error) {
            return res.status(400).json({
                success: false,
                message: validation.error,
            });
        }

        if (Object.keys(validation.updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update",
            });
        }

        const post = await CommunityPost.findOne({
            _id: postId,
            isDeleted: false,
        });

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found",
            });
        }

        const access = await checkCollegeMembership(
            req.user,
            post.college
        );

        if (access.status) {
            return res.status(access.status).json({
                success: false,
                message: access.message,
            });
        }

        if (post.author.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "You can only update your own posts",
            });
        }

        Object.assign(post, validation.updates);

        await post.save();
        await populatePost(post);

        return res.status(200).json({
            success: true,
            message: "Community post updated successfully",
            post: formatPost(post, req.user._id),
        });

    } catch (error) {
        console.error("Update Community Post Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update community post",
        });
    }
};

// DELETE OWN COMMUNITY POST (SOFT DELETE)
export const deleteCommunityPost = async (req, res) => {
    try {
        const { postId } = req.params;

        if (!mongoose.isValidObjectId(postId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid post ID",
            });
        }

        const post = await CommunityPost.findOne({
            _id: postId,
            isDeleted: false,
        });

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found",
            });
        }

        const access = await checkCollegeMembership(
            req.user,
            post.college
        );

        if (access.status) {
            return res.status(access.status).json({
                success: false,
                message: access.message,
            });
        }

        if (post.author.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "You can only delete your own posts",
            });
        }

        post.isDeleted = true;
        post.deletedAt = new Date();

        await post.save();

        return res.status(200).json({
            success: true,
            message: "Community post deleted successfully",
        });

    } catch (error) {
        console.error("Delete Community Post Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete community post",
        });
    }
};

// ADD COMMENT TO A POST
export const addComment = async (req, res) => {
    try {
        const { postId } = req.params;
        const { text } = req.body || {};

        if (!mongoose.isValidObjectId(postId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid post ID",
            });
        }

        if (
            typeof text !== "string" ||
            !text.trim() ||
            text.trim().length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "Comment must contain 1 to 1000 characters",
            });
        }

        const post = await CommunityPost.findOne({
            _id: postId,
            isDeleted: false,
        });

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found",
            });
        }

        const access = await checkCollegeMembership(
            req.user,
            post.college
        );

        if (access.status) {
            return res.status(access.status).json({
                success: false,
                message: access.message,
            });
        }

        post.comments.push({
            user: req.user._id,
            text: text.trim(),
        });

        await post.save();
        await populatePost(post);

        return res.status(201).json({
            success: true,
            message: "Comment added successfully",
            post: formatPost(post, req.user._id),
        });

    } catch (error) {
        console.error("Add Comment Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to add comment",
        });
    }
};

// LIKE OR UNLIKE A POST
export const togglePostLike = async (req, res) => {
    try {
        const { postId } = req.params;

        if (!mongoose.isValidObjectId(postId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid post ID",
            });
        }

        const post = await CommunityPost.findOne({
            _id: postId,
            isDeleted: false,
        });

        if (!post) {
            return res.status(404).json({
                success: false,
                message: "Post not found",
            });
        }

        const access = await checkCollegeMembership(
            req.user,
            post.college
        );

        if (access.status) {
            return res.status(access.status).json({
                success: false,
                message: access.message,
            });
        }

        const userId = req.user._id.toString();

        const alreadyLiked = post.likes.some(
            (id) => id.toString() === userId
        );

        if (alreadyLiked) {
            post.likes.pull(req.user._id);
        } else {
            post.likes.addToSet(req.user._id);
        }

        await post.save();

        return res.status(200).json({
            success: true,
            liked: !alreadyLiked,
            likesCount: post.likes.length,
            message: alreadyLiked
                ? "Post unliked successfully"
                : "Post liked successfully",
        });

    } catch (error) {
        console.error("Toggle Post Like Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update post like",
        });
    }
};
