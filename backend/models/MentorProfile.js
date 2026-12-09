
import mongoose from "mongoose";

// Individual qualification details
const qualificationSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },

        institution: {
            type: String,
            default: "",
            trim: true,
        },

        year: {
            type: Number,
            min: 1900,
            max: 2100,
        },
    },
    {
        _id: false,
    }
);

// Mentor profile schema
const mentorProfileSchema = new mongoose.Schema(
    {
        // Link to existing User account
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },

        // Professional introduction
        headline: {
            type: String,
            default: "",
            trim: true,
            maxlength: 120,
        },

        mentorBio: {
            type: String,
            default: "",
            trim: true,
            maxlength: 1000,
        },

        // Expertise and teaching information
        expertise: {
            type: [String],
            default: [],
        },

        subjects: {
            type: [String],
            default: [],
        },

        // Professional experience
        experienceYears: {
            type: Number,
            default: 0,
            min: 0,
            max: 60,
        },

        qualifications: {
            type: [qualificationSchema],
            default: [],
        },

        currentOrganization: {
            type: String,
            default: "",
            trim: true,
        },

        // Mentorship preferences
        mentorshipMode: {
            type: String,
            enum: ["online", "offline", "both"],
            default: "online",
        },

        isAcceptingMentees: {
            type: Boolean,
            default: false,
        },

        // Admin-controlled verification
        verificationStatus: {
            type: String,
            enum: ["pending", "verified", "rejected"],
            default: "pending",
        },

        verifiedAt: {
            type: Date,
            default: null,
        },

        verifiedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        rejectionReason: {
            type: String,
            default: "",
            trim: true,
            maxlength: 500,
        },
    },
    {
        timestamps: true,
    }
);

const MentorProfile = mongoose.model(
    "MentorProfile",
    mentorProfileSchema
);

export default MentorProfile;
