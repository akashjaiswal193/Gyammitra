
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        // Basic user information
        name: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },

        password: {
            type: String,
            required: true,
        },

        // User role and account status
        role: {
            type: String,
            enum: ["student", "mentor", "admin"],
            default: "student",
        },

        isActive: {
            type: Boolean,
            default: true,
        },

        // College information
        college: {
            type: String,
            required: true,
        },

        collegeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "College",
            default: null,
        },

        branch: {
            type: String,
            required: true,
        },

        year: {
            type: Number,
            required: true,
            min: 1,
            max: 6,
        },

        // User profile information
        bio: {
            type: String,
            default: "",
            maxlength: 500,
        },

        profilePicture: {
            url: {
                type: String,
                default: "",
            },
            publicId: {
                type: String,
                default: "",
            },
        },

        skills: {
            type: [String],
            default: [],
        },

        interests: {
            type: [String],
            default: [],
        },

        socialLinks: {
            linkedin: {
                type: String,
                default: "",
            },
            github: {
                type: String,
                default: "",
            },
            portfolio: {
                type: String,
                default: "",
            },
        },
    },
    {
        timestamps: true,
    }
);

const User = mongoose.model("User", userSchema);

export default User;
