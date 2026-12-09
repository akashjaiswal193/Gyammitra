import mongoose from "mongoose";
import AIConversation from "../models/AIConversation.js";
import {
    askAcademicQuestion as generateAnswer,
    generateAcademicStudyContent,
    generateConversationReply,
} from "../services/aiService.js";

export const askAcademicQuestion = async (req, res) => {
    try {
        const {
            question,
            subject = "General",
            academicLevel = "College student",
        } = req.body || {};

        // Validate question
        if (
            typeof question !== "string" ||
            !question.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter an academic question",
            });
        }

        if (question.trim().length > 4000) {
            return res.status(400).json({
                success: false,
                message: "Question cannot exceed 4000 characters",
            });
        }

        // Validate subject
        if (
            typeof subject !== "string" ||
            subject.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Subject must be a string of maximum 100 characters",
            });
        }

        // Validate academic level
        if (
            typeof academicLevel !== "string" ||
            academicLevel.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Academic level must be a string of maximum 100 characters",
            });
        }

        const result = await generateAnswer({
            question: question.trim(),
            subject: subject.trim() || "General",
            academicLevel: academicLevel.trim() || "College student",
        });

        return res.status(200).json({
            success: true,
            message: "AI answer generated successfully",
            data: {
                question: question.trim(),
                subject: subject.trim() || "General",
                answer: result.answer,
                model: result.model,
            },
        });

    } catch (error) {
        console.error("AI Academic Assistant Error:", error);

        // Quota or rate limit errors
        if (error.status === 429 || error.code === 429) {
            return res.status(429).json({
                success: false,
                message: "AI request limit reached. Please try again later.",
            });
        }

        // Invalid API key or provider configuration
        if (
            error.status === 401 ||
            error.status === 403 ||
            error.code === 401 ||
            error.code === 403
        ) {
            return res.status(503).json({
                success: false,
                message: "AI service configuration or access error. Check server configuration.",
            });
        }

        if (error.status === 503 || error.code === 503) {
            return res.status(503).json({
            success: false,
            message: "Gemini is temporarily overloaded. Please try again shortly."
            });
        }

        return res.status(502).json({
            success: false,
            message: "AI service is temporarily unavailable. Please try again.",
        });
    }
};


const handleStudyContent = async (req, res, task) => {
    try {
        const {
            content,
            subject = "General",
            academicLevel = "College student",
        } = req.body || {};

        if (
            typeof content !== "string" ||
            !content.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide academic content",
            });
        }

        if (content.trim().length > 12000) {
            return res.status(400).json({
                success: false,
                message: "Content cannot exceed 12000 characters",
            });
        }

        if (
            typeof subject !== "string" ||
            subject.trim().length > 100 ||
            typeof academicLevel !== "string" ||
            academicLevel.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid subject or academic level",
            });
        }

        const output = await generateAcademicStudyContent({
            content: content.trim(),
            subject: subject.trim(),
            academicLevel: academicLevel.trim(),
            task,
        });

        return res.status(200).json({
            success: true,
            message: task === "summary"
                ? "Academic summary generated successfully"
                : "Study notes generated successfully",
            data: {
                subject,
                task,
                result: output.result,
                model: output.model,
            },
        });

    } catch (error) {
        console.error("AI Study Content Error:", error);

        const status = Number(error.status || error.code);

        if (status === 429 || status === 503) {
            return res.status(status).json({
                success: false,
                message: "AI service is temporarily busy. Please try again.",
            });
        }

        return res.status(502).json({
            success: false,
            message: "Unable to generate academic content",
        });
    }
};

export const summarizeAcademicContent = (req, res) =>
    handleStudyContent(req, res, "summary");

export const generateStudyNotes = (req, res) =>
    handleStudyContent(req, res, "notes");


const MAX_HISTORY_MESSAGES = 12;

// CREATE NEW CONVERSATION
export const createConversation = async (req, res) => {
    try {
        const { title, subject = "General" } = req.body || {};

        if (
            title !== undefined &&
            (typeof title !== "string" || title.trim().length > 120)
        ) {
            return res.status(400).json({
                success: false,
                message: "Title must be a string of maximum 120 characters",
            });
        }

        if (
            typeof subject !== "string" ||
            subject.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Subject must be a string of maximum 100 characters",
            });
        }

        const conversation = await AIConversation.create({
            user: req.user._id,
            title: title?.trim() || "New conversation",
            subject: subject.trim() || "General",
        });

        return res.status(201).json({
            success: true,
            message: "Conversation created successfully",
            conversation,
        });

    } catch (error) {
        console.error("Create Conversation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create conversation",
        });
    }
};

// SEND MESSAGE AND GET AI RESPONSE
export const sendConversationMessage = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const { question, subject } = req.body || {};

        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        if (
            typeof question !== "string" ||
            !question.trim() ||
            question.trim().length > 4000
        ) {
            return res.status(400).json({
                success: false,
                message: "Question must contain 1 to 4000 characters",
            });
        }

        if (
            subject !== undefined &&
            (typeof subject !== "string" || subject.trim().length > 100)
        ) {
            return res.status(400).json({
                success: false,
                message: "Subject must be a string of maximum 100 characters",
            });
        }

        // Only the owner can access this conversation
        const conversation = await AIConversation.findOne({
            _id: conversationId,
            user: req.user._id,
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const selectedSubject =
            subject?.trim() || conversation.subject || "General";

        // Use recent history to control context size
        const recentHistory = conversation.messages
            .slice(-MAX_HISTORY_MESSAGES)
            .map((message) => ({
                role: message.role,
                content: message.content,
            }));

        const aiResponse = await generateConversationReply({
            messages: recentHistory,
            question: question.trim(),
            subject: selectedSubject,
        });

        // Save both messages after successful AI generation
        conversation.messages.push(
            {
                role: "user",
                content: question.trim(),
            },
            {
                role: "assistant",
                content: aiResponse.answer,
            }
        );

        conversation.subject = selectedSubject;

        // Generate conversation title from first question
        if (
            conversation.title === "New conversation" &&
            recentHistory.length === 0
        ) {
            conversation.title = question.trim().slice(0, 60);
        }

        await conversation.save();

        return res.status(200).json({
            success: true,
            message: "AI response generated successfully",
            conversationId: conversation._id,
            data: {
                question: question.trim(),
                answer: aiResponse.answer,
                subject: selectedSubject,
                model: aiResponse.model,
            },
        });

    } catch (error) {
        console.error("Conversation Message Error:", error);

        const status = Number(error.status || error.code);

        if (status === 429 || status === 503) {
            return res.status(status).json({
                success: false,
                message: "AI service is temporarily busy. Please try again.",
            });
        }

        return res.status(502).json({
            success: false,
            message: "Failed to generate AI response",
        });
    }
};

// GET MY CONVERSATIONS
export const getMyConversations = async (req, res) => {
    try {
        const conversations = await AIConversation.find({
            user: req.user._id,
        })
            .select("title subject messages createdAt updatedAt")
            .sort({ updatedAt: -1 })
            .lean();

        const formattedConversations = conversations.map((item) => ({
            _id: item._id,
            title: item.title,
            subject: item.subject,
            messageCount: item.messages.length,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
        }));

        return res.status(200).json({
            success: true,
            count: formattedConversations.length,
            conversations: formattedConversations,
        });

    } catch (error) {
        console.error("Get Conversations Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch conversations",
        });
    }
};

// GET ONE CONVERSATION WITH FULL HISTORY
export const getConversationById = async (req, res) => {
    try {
        const { conversationId } = req.params;

        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const conversation = await AIConversation.findOne({
            _id: conversationId,
            user: req.user._id,
        }).select("-__v");

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        return res.status(200).json({
            success: true,
            conversation,
        });

    } catch (error) {
        console.error("Get Conversation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch conversation",
        });
    }
};

// DELETE MY CONVERSATION
export const deleteConversation = async (req, res) => {
    try {
        const { conversationId } = req.params;

        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID",
            });
        }

        const conversation = await AIConversation.findOneAndDelete({
            _id: conversationId,
            user: req.user._id,
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Conversation deleted successfully",
        });

    } catch (error) {
        console.error("Delete Conversation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete conversation",
        });
    }
};
