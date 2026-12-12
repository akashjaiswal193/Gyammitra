
import mongoose from "mongoose";
import User from "../models/User.js";
import College from "../models/College.js";
import MentorProfile from "../models/MentorProfile.js";
import MentorshipSession from "../models/MentorshipSession.js";

const getStudentCollege = async (req, res) => {
    if (req.user.role !== "student") {
        res.status(403).json({
            success: false,
            message: "Only students can book mentorship sessions",
        });
        return null;
    }

    if (!req.user.collegeId) {
        res.status(400).json({
            success: false,
            message: "Join a college before booking sessions",
        });
        return null;
    }

    const college = await College.findOne({
        _id: req.user.collegeId,
        isActive: true,
    }).select("_id name");

    if (!college) {
        res.status(404).json({
            success: false,
            message: "Active college not found",
        });
        return null;
    }

    return college;
};

// 13.2 - DISCOVER AVAILABLE GROUP SESSIONS
export const getAvailableGroupSessions = async (req, res) => {
    try {
        const college = await getStudentCollege(req, res);

        if (!college) return;

        const page = Math.max(
            1,
            parseInt(req.query.page, 10) || 1
        );

        const limit = Math.min(
            50,
            Math.max(1, parseInt(req.query.limit, 10) || 10)
        );

        const filter = {
            college: college._id,
            mentor: { $ne: req.user._id },
            status: "scheduled",
            scheduledAt: { $gt: new Date() },

            "participants.student": {
                $ne: req.user._id,
            },

            // Exclude full sessions
            $expr: {
                $lt: [
                    {
                        $size: {
                            $ifNull: ["$participants", []],
                        },
                    },
                    {
                        $ifNull: ["$maxParticipants", 10],
                    },
                ],
            },
        };

        if (req.query.subject) {
            filter.subject = req.query.subject.trim();
        }

        if (req.query.mode) {
            if (!["online", "offline"].includes(req.query.mode)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid session mode",
                });
            }

            filter.mode = req.query.mode;
        }

        const [sessions, total] = await Promise.all([
            MentorshipSession.find(filter)
                .select(
                    "-meetingLink -location -__v"
                )
                .populate("mentor", "name profilePicture.url")
                .populate(
                    "mentorProfile",
                    "headline expertise experienceYears"
                )
                .sort({ scheduledAt: 1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),

            MentorshipSession.countDocuments(filter),
        ]);

        const formattedSessions = sessions.map((session) => {
            const capacity = session.maxParticipants ?? 10;
            const participantCount = session.participants?.length || 0;

            return {
                ...session,
                participantCount,
                availableSeats: Math.max(
                    0,
                    capacity - participantCount
                ),
            };
        });

        return res.status(200).json({
            success: true,
            college: college.name,
            count: formattedSessions.length,
            total,
            currentPage: page,
            totalPages: Math.ceil(total / limit),
            sessions: formattedSessions,
        });

    } catch (error) {
        console.error("Discover Sessions Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch available sessions",
        });
    }
};

// 13.3 - BOOK A GROUP MENTORSHIP SESSION
export const bookMentorshipSession = async (req, res) => {
    try {
        const college = await getStudentCollege(req, res);

        if (!college) return;

        const { sessionId } = req.params;

        if (!mongoose.isValidObjectId(sessionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid session ID",
            });
        }

        const now = new Date();

        // Check whether the session is available
        const existingSession = await MentorshipSession.findOne({
            _id: sessionId,
            college: college._id,
            status: "scheduled",
            scheduledAt: { $gt: now },
            mentor: { $ne: req.user._id },
        });

        if (!existingSession) {
            return res.status(404).json({
                success: false,
                message: "Available mentorship session not found",
            });
        }

        // Ensure mentor is still eligible
        const mentor = await User.findOne({
            _id: existingSession.mentor,
            role: "mentor",
            isActive: true,
            collegeId: college._id,
        }).select("_id");

        const mentorProfile = await MentorProfile.findOne({
            user: existingSession.mentor,
            verificationStatus: "verified",
            isAcceptingMentees: true,
        }).select("_id");

        if (!mentor || !mentorProfile) {
            return res.status(409).json({
                success: false,
                message: "This mentor is currently unavailable",
            });
        }

        const alreadyBooked = existingSession.participants.some(
            (participant) =>
                participant.student.toString() ===
                req.user._id.toString()
        );

        if (alreadyBooked) {
            return res.status(409).json({
                success: false,
                message: "You have already booked this session",
            });
        }

        // Atomically reserve one available seat.
        // This prevents two students from taking the last seat.
        const bookedSession = await MentorshipSession.findOneAndUpdate(
            {
                _id: sessionId,
                college: college._id,
                status: "scheduled",
                scheduledAt: { $gt: now },
                "participants.student": {
                    $ne: req.user._id,
                },

                $expr: {
                    $lt: [
                        {
                            $size: {
                                $ifNull: ["$participants", []],
                            },
                        },
                        {
                            $ifNull: ["$maxParticipants", 10],
                        },
                    ],
                },
            },
            {
                $push: {
                    participants: {
                        student: req.user._id,
                        status: "confirmed",
                    },
                },
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!bookedSession) {
            const latestSession = await MentorshipSession.findById(
                sessionId
            ).select("participants maxParticipants status scheduledAt");

            if (
                latestSession &&
                latestSession.participants.some(
                    (participant) =>
                        participant.student.toString() ===
                        req.user._id.toString()
                )
            ) {
                return res.status(409).json({
                    success: false,
                    message: "You have already booked this session",
                });
            }

            return res.status(409).json({
                success: false,
                message: "No seats available or session is no longer bookable",
            });
        }

        const capacity = bookedSession.maxParticipants ?? 10;

        return res.status(201).json({
            success: true,
            message: "Mentorship session booked successfully",
            booking: {
                sessionId: bookedSession._id,
                title: bookedSession.title,
                scheduledAt: bookedSession.scheduledAt,
                status: "confirmed",
            },
            availableSeats: Math.max(
                0,
                capacity - bookedSession.participants.length
            ),
        });

    } catch (error) {
        console.error("Book Mentorship Session Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to book mentorship session",
        });
    }
};

// 13.4 - CANCEL MY BOOKING
export const cancelMentorshipBooking = async (req, res) => {
    try {
        const college = await getStudentCollege(req, res);

        if (!college) return;

        const { sessionId } = req.params;

        if (!mongoose.isValidObjectId(sessionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid session ID",
            });
        }

        // Remove this student's participation.
        // The seat becomes available again.
        const session = await MentorshipSession.findOneAndUpdate(
            {
                _id: sessionId,
                college: college._id,
                status: "scheduled",
                scheduledAt: { $gt: new Date() },
                "participants.student": req.user._id,
            },
            {
                $pull: {
                    participants: {
                        student: req.user._id,
                    },
                },
            },
            {
                new: true,
            }
        );

        if (!session) {
            return res.status(404).json({
                success: false,
                message: "Active booking not found or cancellation is no longer allowed",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Mentorship booking cancelled successfully",
            sessionId: session._id,
            availableSeats: Math.max(
                0,
                (session.maxParticipants ?? 10) -
                    session.participants.length
            ),
        });

    } catch (error) {
        console.error("Cancel Booking Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to cancel booking",
        });
    }
};

// 13.5 - VIEW MY BOOKINGS
export const getMyMentorshipBookings = async (req, res) => {
    try {
        const college = await getStudentCollege(req, res);

        if (!college) return;

        const sessions = await MentorshipSession.find({
            college: college._id,
            "participants.student": req.user._id,
        })
            .populate("mentor", "name profilePicture.url")
            .populate(
                "mentorProfile",
                "headline expertise"
            )
            .sort({ scheduledAt: -1 })
            .lean();

        const bookings = sessions.map((session) => {
            const participant = session.participants.find(
                (item) =>
                    item.student.toString() ===
                    req.user._id.toString()
            );

            const isUpcoming =
                session.status === "scheduled" &&
                session.scheduledAt > new Date();

            return {
                sessionId: session._id,
                title: session.title,
                subject: session.subject,
                mentor: session.mentor,
                mentorProfile: session.mentorProfile,
                scheduledAt: session.scheduledAt,
                durationMinutes: session.durationMinutes,
                mode: session.mode,
                meetingLink: isUpcoming
                    ? session.meetingLink
                    : undefined,
                location: isUpcoming
                    ? session.location
                    : undefined,
                sessionStatus: session.status,
                bookingStatus: participant.status,
                bookedAt: participant.addedAt,
            };
        });

        return res.status(200).json({
            success: true,
            count: bookings.length,
            bookings,
        });

    } catch (error) {
        console.error("My Bookings Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch your bookings",
        });
    }
};
