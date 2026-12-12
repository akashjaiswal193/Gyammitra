
import mongoose from "mongoose";

const participantSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        status: {
            type: String,
            enum: ["invited", "confirmed", "attended", "absent"],
            default: "invited",
        },

        addedAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        _id: false,
    }
);

const mentorshipSessionSchema = new mongoose.Schema(
    {
        mentor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        mentorProfile: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "MentorProfile",
            required: true,
        },

        college: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "College",
            required: true,
            index: true,
        },

        title: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 150,
        },

        description: {
            type: String,
            trim: true,
            default: "",
            maxlength: 2000,
        },

        subject: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100,
        },

        scheduledAt: {
            type: Date,
            required: true,
        },

        durationMinutes: {
            type: Number,
            default: 60,
            min: 15,
            max: 240,
        },

        maxParticipants: {
            type: Number,
            default: 10,
            min: 2,
            max: 100,
        },

        mode: {
            type: String,
            enum: ["online", "offline"],
            required: true,
        },

        meetingLink: {
            type: String,
            trim: true,
            default: "",
        },

        location: {
            type: String,
            trim: true,
            default: "",
            maxlength: 300,
        },

        status: {
            type: String,
            enum: ["scheduled", "cancelled", "completed"],
            default: "scheduled",
        },

        cancellationReason: {
            type: String,
            trim: true,
            default: "",
            maxlength: 500,
        },

        participants: {
            type: [participantSchema],
            default: [],
        },
    },
    {
        timestamps: true,
    }
);

// Efficient mentor dashboard and session listing
mentorshipSessionSchema.index({
    mentor: 1,
    scheduledAt: -1,
});

mentorshipSessionSchema.index({
    college: 1,
    status: 1,
    scheduledAt: 1,
});

const MentorshipSession = mongoose.model(
    "MentorshipSession",
    mentorshipSessionSchema
);

export default MentorshipSession;
