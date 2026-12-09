import User from "../models/User.js";
import College from "../models/College.js";
import MentorProfile from "../models/MentorProfile.js";

import {
    rankMentorCandidates,
} from "../services/mentorMatchingService.js";

export const findMentorMatches = async (req, res) => {
    try {
        const {
            subject = "",
            goal = "",
            preferredMode,
        } = req.body || {};

        // Only students can request mentor recommendations
        if (req.user.role !== "student") {
            return res.status(403).json({
                success: false,
                message: "Only students can request mentor recommendations",
            });
        }

        // Validate request
        if (
            typeof subject !== "string" ||
            subject.length > 100 ||
            typeof goal !== "string" ||
            goal.length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid subject or learning goal",
            });
        }

        if (
            preferredMode !== undefined &&
            !["online", "offline", "both"].includes(preferredMode)
        ) {
            return res.status(400).json({
                success: false,
                message: "Preferred mode must be online, offline or both",
            });
        }

        if (!subject.trim() && !goal.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please provide a subject or learning goal",
            });
        }

        // Retrieve the current student's academic profile
        const student = await User.findById(req.user._id)
            .select(
                "role isActive collegeId branch year skills interests"
            )
            .lean();

        if (!student || !student.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive or unavailable",
            });
        }

        if (!student.collegeId) {
            return res.status(400).json({
                success: false,
                message: "Join a college before finding mentors",
            });
        }

        // Verify that the student's college is active
        const college = await College.findOne({
            _id: student.collegeId,
            isActive: true,
        }).select("_id name");

        if (!college) {
            return res.status(404).json({
                success: false,
                message: "Your college is unavailable",
            });
        }

        // Only verified mentors accepting mentees are eligible
        const mentorFilter = {
            verificationStatus: "verified",
            isAcceptingMentees: true,
        };

        // Match the preferred mode. A mentor accepting both
        // online and offline is eligible for either preference.
        if (
            preferredMode &&
            preferredMode !== "both"
        ) {
            mentorFilter.mentorshipMode = {
                $in: [preferredMode, "both"],
            };
        }

        const mentorProfiles = await MentorProfile.find(
            mentorFilter
        )
            .select(
                "headline mentorBio expertise subjects experienceYears qualifications currentOrganization mentorshipMode user"
            )
            .populate({
                path: "user",
                match: {
                    role: "mentor",
                    isActive: true,
                    collegeId: student.collegeId,
                },
                select: "name branch year profilePicture",
            })
            .lean();

        // Remove profiles whose user does not match the college
        const candidates = mentorProfiles.filter(
            (profile) => profile.user
        );

        if (!candidates.length) {
            return res.status(200).json({
                success: true,
                message: "No verified mentors are currently available for your college",
                count: 0,
                recommendations: [],
            });
        }

        // Ask Gemini to rank eligible mentors
        const result = await rankMentorCandidates({
            student,
            candidates,
            subject: subject.trim(),
            goal: goal.trim(),
            preferredMode: preferredMode || "both",
        });

        // Build safe response fields
        const recommendations = result.recommendations.map(
            (item) => {
                const profile = candidates[item.candidateKey];

                return {
                    mentorId: profile.user._id,
                    mentorName: profile.user.name,
                    profilePicture:
                        profile.user.profilePicture?.url || "",

                    headline: profile.headline,
                    mentorBio: profile.mentorBio,

                    expertise: profile.expertise,
                    subjects: profile.subjects,

                    experienceYears: profile.experienceYears,
                    qualifications: profile.qualifications,
                    currentOrganization:
                        profile.currentOrganization,

                    mentorshipMode: profile.mentorshipMode,

                    matchScore: item.score,
                    matchReason: item.reason,
                };
            }
        );

        return res.status(200).json({
            success: true,
            message: "Mentor recommendations generated successfully",
            college: college.name,
            subject: subject.trim(),
            matchingMethod: result.matchingMethod,
            count: recommendations.length,
            recommendations,
        });

    } catch (error) {
        console.error("Mentor Matching Controller Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate mentor recommendations",
        });
    }
};
