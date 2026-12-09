import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
    {
        role: {
            type: String,
            enum: ["user", "assistant"],
            required: true,
        },

        content: {
            type: String,
            required: true,
            trim: true,
        },

        createdAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        _id: true,
    }
);

const aiConversationSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        title: {
            type: String,
            default: "New conversation",
            trim: true,
            maxlength: 120,
        },

        subject: {
            type: String,
            default: "General",
            trim: true,
            maxlength: 100,
        },

        messages: {
            type: [messageSchema],
            default: [],
        },
    },
    {
        timestamps: true,
    }
);

// Quickly retrieve one user's recent conversations
aiConversationSchema.index({
    user: 1,
    updatedAt: -1,
});

const AIConversation = mongoose.model(
    "AIConversation",
    aiConversationSchema
);

export default AIConversation;
