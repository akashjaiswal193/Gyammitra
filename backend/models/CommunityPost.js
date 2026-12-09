
import mongoose from "mongoose";

// Comment schema
const commentSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        text: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000,
        },

        createdAt: {
            type: Date,
            default: Date.now,
        },
    }
);

// Community post schema
const communityPostSchema = new mongoose.Schema(
    {
        college: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "College",
            required: true,
            index: true,
        },

        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        title: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 150,
        },

        content: {
            type: String,
            required: true,
            trim: true,
            maxlength: 5000,
        },

        category: {
            type: String,
            enum: [
                "discussion",
                "question",
                "announcement",
                "resource",
                "event",
            ],
            default: "discussion",
        },

        tags: {
            type: [String],
            default: [],
        },

        comments: {
            type: [commentSchema],
            default: [],
        },

        likes: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],

        isDeleted: {
            type: Boolean,
            default: false,
        },

        deletedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Improve college feed queries
communityPostSchema.index({
    college: 1,
    createdAt: -1,
});

communityPostSchema.index({
    college: 1,
    category: 1,
    createdAt: -1,
});

const CommunityPost = mongoose.model(
    "CommunityPost",
    communityPostSchema
);

export default CommunityPost;
