
import mongoose from "mongoose";
import User from "../models/User.js";
import College from "../models/College.js";
import MentorProfile from "../models/MentorProfile.js";
import MentorshipSession from "../models/MentorshipSession.js";

const allowedSessionFields = [
    "title",
    "description",
    "subject",
    "scheduledAt",
    "durationMinutes",
    "mode",
    "meetingLink",
    "location",
    "maxParticipants",
];

const findOwnedSession = async (sessionId, mentorId) => {
    if (!mongoose.isValidObjectId(sessionId)) {
        return { error: "Invalid session ID", status: 400 };
    }

    const session = await MentorshipSession.findOne({
        _id: sessionId,
        mentor: mentorId,
    });

    if (!session) {
        return { error: "Mentorship session not found", status: 404 };
    }

    return { session };
};

const validateSessionData = (body, isCreate = false) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return { error: "Invalid request body" };
    }

    const invalidFields = Object.keys(body).filter(
        (field) => !allowedSessionFields.includes(field)
    );

    if (invalidFields.length) {
        return {
            error: `Fields cannot be changed: ${invalidFields.join(", ")}`,
        };
    }

    const updates = {};

    if (isCreate && (!body.title || !body.subject || !body.scheduledAt || !body.mode)) {
        return {
            error: "Title, subject, scheduledAt and mode are required",
        };
    }

    if (body.title !== undefined) {
        if (
            typeof body.title !== "string" ||
            body.title.trim().length < 3 ||
            body.title.trim().length > 150
        ) {
            return { error: "Title must contain 3 to 150 characters" };
        }

        updates.title = body.title.trim();
    }

    if (body.description !== undefined) {
        if (
            typeof body.description !== "string" ||
            body.description.length > 2000
        ) {
            return { error: "Description cannot exceed 2000 characters" };
        }

        updates.description = body.description.trim();
    }

    if (body.subject !== undefined) {
        if (
            typeof body.subject !== "string" ||
            !body.subject.trim() ||
            body.subject.trim().length > 100
        ) {
            return { error: "Enter a valid subject" };
        }

        updates.subject = body.subject.trim();
    }

    if (body.scheduledAt !== undefined) {
        const date = new Date(body.scheduledAt);

        if (Number.isNaN(date.getTime()) || date <= new Date()) {
            return { error: "Session must be scheduled for a future date and time" };
        }

        updates.scheduledAt = date;
    }

    if (body.durationMinutes !== undefined) {
        const duration = Number(body.durationMinutes);

        if (!Number.isInteger(duration) || duration < 15 || duration > 240) {
            return { error: "Duration must be between 15 and 240 minutes" };
        }

        updates.durationMinutes = duration;
    }

    if (body.mode !== undefined) {
        if (!["online", "offline"].includes(body.mode)) {
            return { error: "Session mode must be online or offline" };
        }

        updates.mode = body.mode;
    }

    if (body.meetingLink !== undefined) {
        if (
            typeof body.meetingLink !== "string" ||
            body.meetingLink.length > 2000
        ) {
            return { error: "Invalid meeting link" };
        }

        const value = body.meetingLink.trim();

        if (value) {
            try {
                const url = new URL(value);

                if (!["https:", "http:"].includes(url.protocol)) {
                    return { error: "Meeting link must use HTTP or HTTPS" };
                }
            } catch {
                return { error: "Please provide a valid meeting link" };
            }
        }

        updates.meetingLink = value;
    }

    if (body.location !== undefined) {
        if (
            typeof body.location !== "string" ||
            body.location.length > 300
        ) {
            return { error: "Location cannot exceed 300 characters" };
        }

        updates.location = body.location.trim();
    }

    if (body.maxParticipants !== undefined) {
    const capacity = Number(body.maxParticipants);

    if (
            !Number.isInteger(capacity) ||
            capacity < 2 ||
            capacity > 100
        ) {
            return {
                error: "Maximum participants must be between 2 and 100",
            };
        }

        updates.maxParticipants = capacity;
    }

    return { updates };
};

const validateSessionModeDetails = (mode, meetingLink, location) => {
    if (mode === "online" && !meetingLink) {
        return "A meeting link is required for online sessions";
    }

    if (mode === "offline" && !location) {
        return "A location is required for offline sessions";
    }

    return null;
};

// 12.1 – MENTOR DASHBOARD
export const getMentorDashboard = async (req, res) => {
    try {
        const profile = await MentorProfile.findOne({
            user: req.user._id,
        }).select(
            "headline expertise subjects verificationStatus isAcceptingMentees"
        );

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: "Mentor profile not found",
            });
        }

        const now = new Date();

        const [
            totalSessions,
            upcomingSessions,
            completedSessions,
            cancelledSessions,
            participantStats,
            upcoming,
        ] = await Promise.all([
            MentorshipSession.countDocuments({
                mentor: req.user._id,
            }),

            MentorshipSession.countDocuments({
                mentor: req.user._id,
                status: "scheduled",
                scheduledAt: { $gt: now },
            }),

            MentorshipSession.countDocuments({
                mentor: req.user._id,
                status: "completed",
            }),

            MentorshipSession.countDocuments({
                mentor: req.user._id,
                status: "cancelled",
            }),

            MentorshipSession.aggregate([
                { $match: { mentor: req.user._id } },
                {
                    $project: {
                        participantCount: { $size: "$participants" },
                    },
                },
                {
                    $group: {
                        _id: null,
                        totalParticipants: { $sum: "$participantCount" },
                    },
                },
            ]),

            MentorshipSession.find({
                mentor: req.user._id,
                status: "scheduled",
                scheduledAt: { $gt: now },
            })
                .sort({ scheduledAt: 1 })
                .limit(5)
                .select("title subject scheduledAt durationMinutes mode"),
        ]);

        return res.status(200).json({
            success: true,
            dashboard: {
                mentorProfile: profile,
                statistics: {
                    totalSessions,
                    upcomingSessions,
                    completedSessions,
                    cancelledSessions,
                    totalParticipants:
                        participantStats[0]?.totalParticipants || 0,
                },
                upcomingSessionsList: upcoming,
            },
        });

    } catch (error) {
        console.error("Mentor Dashboard Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load mentor dashboard",
        });
    }
};

// 12.2 – CREATE MENTORSHIP SESSION
export const createMentorshipSession = async (req, res) => {
    try {
        const validation = validateSessionData(req.body, true);

        if (validation.error) {
            return res.status(400).json({
                success: false,
                message: validation.error,
            });
        }

        const profile = await MentorProfile.findOne({
            user: req.user._id,
            verificationStatus: "verified",
            isAcceptingMentees: true,
        });

        if (!profile) {
            return res.status(403).json({
                success: false,
                message: "A verified mentor profile accepting mentees is required to create sessions",
            });
        }

        if (!req.user.collegeId) {
            return res.status(400).json({
                success: false,
                message: "Your account is not connected to a college",
            });
        }

        const college = await College.findOne({
            _id: req.user.collegeId,
            isActive: true,
        }).select("_id");

        if (!college) {
            return res.status(404).json({
                success: false,
                message: "Active college not found",
            });
        }

        const detailsError = validateSessionModeDetails(
            validation.updates.mode,
            validation.updates.meetingLink || "",
            validation.updates.location || ""
        );

        if (detailsError) {
            return res.status(400).json({
                success: false,
                message: detailsError,
            });
        }

        const session = await MentorshipSession.create({
            ...validation.updates,
            mentor: req.user._id,
            mentorProfile: profile._id,
            college: college._id,
        });

        return res.status(201).json({
            success: true,
            message: "Mentorship session created successfully",
            session,
        });

    } catch (error) {
        console.error("Create Mentorship Session Error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create mentorship session",
        });
    }
};

// GET MY MENTORSHIP SESSIONS
export const getMyMentorshipSessions = async (req, res) => {
    try {
        const { status, period } = req.query;

        const filter = {
            mentor: req.user._id,
        };

        if (status) {
            if (!["scheduled", "cancelled", "completed"].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid session status",
                });
            }

            filter.status = status;
        }

        if (period === "upcoming") {
            filter.status = "scheduled";
            filter.scheduledAt = { $gt: new Date() };
        } else if (period === "past") {
            filter.scheduledAt = { $lte: new Date() };
        } else if (period && period !== "all") {
            return res.status(400).json({
                success: false,
                message: "Period must be upcoming, past or all",
            });
        }

        const sessions = await MentorshipSession.find(filter)
            .populate("participants.student", "name profilePicture.url branch year")
            .sort({ scheduledAt: -1 });

        return res.status(200).json({
            success: true,
            count: sessions.length,
            sessions,
        });

    } catch (error) {
        console.error("Get Mentor Sessions Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch mentorship sessions",
        });
    }
};

// 12.3 – EDIT OWN SESSION
export const updateMentorshipSession = async (req, res) => {
    try {
        const result = await findOwnedSession(
            req.params.sessionId,
            req.user._id
        );

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error,
            });
        }

        const { session } = result;

        if (
            session.status !== "scheduled" ||
            session.scheduledAt <= new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Only future scheduled sessions can be edited",
            });
        }

        const validation = validateSessionData(req.body);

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

        const finalMode = validation.updates.mode || session.mode;
        const finalMeetingLink =
            validation.updates.meetingLink ?? session.meetingLink;
        const finalLocation =
            validation.updates.location ?? session.location;

        const detailsError = validateSessionModeDetails(
            finalMode,
            finalMeetingLink,
            finalLocation
        );

        if (detailsError) {
            return res.status(400).json({
                success: false,
                message: detailsError,
            });
        }

        Object.assign(session, validation.updates);

        await session.save();

        return res.status(200).json({
            success: true,
            message: "Mentorship session updated successfully",
            session,
        });

    } catch (error) {
        console.error("Update Mentorship Session Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update mentorship session",
        });
    }
};

// CANCEL OWN SESSION
export const cancelMentorshipSession = async (req, res) => {
    try {
        const result = await findOwnedSession(
            req.params.sessionId,
            req.user._id
        );

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error,
            });
        }

        const { session } = result;

        if (
            session.status !== "scheduled" ||
            session.scheduledAt <= new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Only future scheduled sessions can be cancelled",
            });
        }

        const { reason = "" } = req.body || {};

        if (
            typeof reason !== "string" ||
            reason.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Cancellation reason cannot exceed 500 characters",
            });
        }

        session.status = "cancelled";
        session.cancellationReason = reason.trim();

        await session.save();

        return res.status(200).json({
            success: true,
            message: "Mentorship session cancelled successfully",
            session,
        });

    } catch (error) {
        console.error("Cancel Mentorship Session Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to cancel mentorship session",
        });
    }
};

// MARK SESSION AS COMPLETED
export const completeMentorshipSession = async (req, res) => {
    try {
        const result = await findOwnedSession(
            req.params.sessionId,
            req.user._id
        );

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error,
            });
        }

        const { session } = result;

        if (
            session.status !== "scheduled" ||
            session.scheduledAt > new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Only started or past scheduled sessions can be completed",
            });
        }

        session.status = "completed";
        await session.save();

        return res.status(200).json({
            success: true,
            message: "Mentorship session marked as completed",
            session,
        });

    } catch (error) {
        console.error("Complete Mentorship Session Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to complete mentorship session",
        });
    }
};

// 12.4 – ADD A STUDENT TO A SESSION
export const addSessionParticipant = async (req, res) => {
    try {
        const result = await findOwnedSession(
            req.params.sessionId,
            req.user._id
        );

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error,
            });
        }

        const { session } = result;
        const { studentId } = req.body || {};

        if (!mongoose.isValidObjectId(studentId)) {
            return res.status(400).json({
                success: false,
                message: "Valid student ID is required",
            });
        }

        if (
            session.status !== "scheduled" ||
            session.scheduledAt <= new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Participants can only be added to future scheduled sessions",
            });
        }

        const student = await User.findOne({
            _id: studentId,
            role: "student",
            isActive: true,
            collegeId: session.college,
        }).select("_id");

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Active student from this college not found",
            });
        }

        const alreadyAdded = session.participants.some(
            (item) => item.student.toString() === studentId.toString()
        );

        if (alreadyAdded) {
            return res.status(409).json({
                success: false,
                message: "Student is already participating in this session",
            });
        }

        session.participants.push({
            student: student._id,
            status: "confirmed",
        });

        await session.save();

        return res.status(200).json({
            success: true,
            message: "Student added to mentorship session",
            participantCount: session.participants.length,
        });

    } catch (error) {
        console.error("Add Session Participant Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to add session participant",
        });
    }
};

// UPDATE PARTICIPANT STATUS
export const updateSessionParticipant = async (req, res) => {
    try {
        const result = await findOwnedSession(
            req.params.sessionId,
            req.user._id
        );

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error,
            });
        }

        const { session } = result;
        const { studentId } = req.params;
        const { status } = req.body || {};

        if (!mongoose.isValidObjectId(studentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID",
            });
        }

        if (!["invited", "confirmed", "attended", "absent"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid participant status",
            });
        }

        if (session.status === "cancelled") {
            return res.status(400).json({
                success: false,
                message: "Participants cannot be changed on a cancelled session",
            });
        }

        if (
            ["attended", "absent"].includes(status) &&
            session.scheduledAt > new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Attendance can only be recorded after the session starts",
            });
        }

        const participant = session.participants.find(
            (item) => item.student.toString() === studentId.toString()
        );

        if (!participant) {
            return res.status(404).json({
                success: false,
                message: "Participant not found in this session",
            });
        }

        participant.status = status;
        await session.save();

        return res.status(200).json({
            success: true,
            message: "Participant status updated successfully",
            participant,
        });

    } catch (error) {
        console.error("Update Participant Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update participant",
        });
    }
};

// REMOVE A STUDENT FROM A SESSION
export const removeSessionParticipant = async (req, res) => {
    try {
        const result = await findOwnedSession(
            req.params.sessionId,
            req.user._id
        );

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error,
            });
        }

        const { session } = result;
        const { studentId } = req.params;

        if (!mongoose.isValidObjectId(studentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID",
            });
        }

        if (
            session.status !== "scheduled" ||
            session.scheduledAt <= new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Participants can only be removed before the session starts",
            });
        }

        const participantIndex = session.participants.findIndex(
            (item) => item.student.toString() === studentId.toString()
        );

        if (participantIndex === -1) {
            return res.status(404).json({
                success: false,
                message: "Participant not found",
            });
        }

        session.participants.splice(participantIndex, 1);
        await session.save();

        return res.status(200).json({
            success: true,
            message: "Student removed from mentorship session",
            participantCount: session.participants.length,
        });

    } catch (error) {
        console.error("Remove Session Participant Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to remove session participant",
        });
    }
};

// 12.5 – MENTOR ACTIVITY HISTORY
export const getMentorActivity = async (req, res) => {
    try {
        const sessions = await MentorshipSession.find({
            mentor: req.user._id,
        })
            .select(
                "title subject scheduledAt status participants createdAt updatedAt"
            )
            .sort({ updatedAt: -1 })
            .limit(20)
            .lean();

        const activity = sessions.map((session) => ({
            sessionId: session._id,
            title: session.title,
            subject: session.subject,
            scheduledAt: session.scheduledAt,
            status: session.status,
            participantCount: session.participants.length,
            lastUpdatedAt: session.updatedAt,
        }));

        return res.status(200).json({
            success: true,
            count: activity.length,
            activity,
        });

    } catch (error) {
        console.error("Mentor Activity Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch mentor activity",
        });
    }
};
