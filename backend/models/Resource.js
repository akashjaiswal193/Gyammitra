import mongoose from "mongoose";

// Resource rating and feedback
const ratingSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
        },

        feedback: {
            type: String,
            trim: true,
            default: "",
            maxlength: 1000,
        },

        createdAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        _id: false,
    }
);

const resourceSchema = new mongoose.Schema(
    {
        // Basic resource information
        title: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            trim: true,
            default: "",
        },

        resourceType: {
            type: String,
            enum: ["video", "pdf", "notes", "document"],
            required: true,
        },

        // Cloudinary information
        fileUrl: {
            type: String,
            required: true,
        },

        publicId: {
            type: String,
            required: true,
        },

        // Ownership
        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        collegeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "College",
            required: true,
        },

        // Academic classification
        subject: {
            type: String,
            trim: true,
            default: "",
        },

        branch: {
            type: String,
            trim: true,
            default: "",
        },

        year: {
            type: Number,
            min: 1,
            max: 6,
        },

        tags: {
            type: [String],
            default: [],
        },

        // Admin approval
        isApproved: {
            type: Boolean,
            default: false,
        },

        rejectionReason: {
            type: String,
            default: "",
        },

        isActive: {
            type: Boolean,
            default: true,
        },

        // Phase 9: Resource bookmarks
        bookmarkedBy: {
            type: [
                {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                },
            ],
            default: [],
        },

        // Phase 9: Resource view tracking
        viewCount: {
            type: Number,
            default: 0,
            min: 0,
        },

        // Phase 9: Ratings and feedback
        ratings: {
            type: [ratingSchema],
            default: [],
        },

        averageRating: {
            type: Number,
            default: 0,
            min: 0,
            max: 5,
        },

        ratingCount: {
            type: Number,
            default: 0,
            min: 0,
        },
    },
    {
        timestamps: true,
    }
);

// Indexes for resource discovery
resourceSchema.index({
    collegeId: 1,
    isApproved: 1,
    isActive: 1,
    createdAt: -1,
});

resourceSchema.index({
    collegeId: 1,
    subject: 1,
    branch: 1,
    year: 1,
});

resourceSchema.index({
    collegeId: 1,
    resourceType: 1,
});

resourceSchema.index({
    collegeId: 1,
    averageRating: -1,
});

resourceSchema.index({
    collegeId: 1,
    viewCount: -1,
});

const Resource = mongoose.model("Resource", resourceSchema);

export default Resource;
