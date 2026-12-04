import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name:{
            type: String,
            require: true,
            trim: true,
        },

        email: {
            type: String,
            require: true,
            unique: true,
            lowercase: true,
            trim: true,
        },

        password: {
            type: String,
            required: true,
        },

        role: {
            type: String,
            enum: ["student", "mentor", "admin"],
            default: "student",
        },

        isActive: {
            type: Boolean,
            default: true,
        },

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
    },
    {
        timestamps: true,
    }
)

const User = mongoose.model("User", userSchema);

export default User;