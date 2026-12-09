import MentorProfile from "../models/MentorProfile.js";

const allowedFields = [
    "headline",
    "mentorBio",
    "expertise",
    "subjects",
    "experienceYears",
    "qualifications",
    "currentOrganization",
    "mentorshipMode",
    "isAcceptingMentees",
];

const validateMentorData = (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return "Invalid request body";
    }

    const invalidFields = Object.keys(body).filter(
        (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length) {
        return `Fields cannot be updated: ${invalidFields.join(", ")}`;
    }

    for (const field of ["headline", "mentorBio", "currentOrganization"]) {
        if (body[field] !== undefined && typeof body[field] !== "string") {
            return `${field} must be a string`;
        }
    }

    for (const field of ["expertise", "subjects"]) {
        if (
            body[field] !== undefined &&
            (!Array.isArray(body[field]) ||
                !body[field].every((item) => typeof item === "string"))
        ) {
            return `${field} must be an array of strings`;
        }
    }

    if (body.experienceYears !== undefined) {
        const years = Number(body.experienceYears);

        if (!Number.isInteger(years) || years < 0 || years > 60) {
            return "Experience must be between 0 and 60 years";
        }

        body.experienceYears = years;
    }

    if (body.mentorshipMode !== undefined &&
        !["online", "offline", "both"].includes(body.mentorshipMode)) {
        return "Invalid mentorship mode";
    }

    if (
        body.isAcceptingMentees !== undefined &&
        typeof body.isAcceptingMentees !== "boolean"
    ) {
        return "isAcceptingMentees must be true or false";
    }

    if (body.qualifications !== undefined) {
        if (
            !Array.isArray(body.qualifications) ||
            !body.qualifications.every(
                (item) =>
                    item &&
                    typeof item === "object" &&
                    !Array.isArray(item) &&
                    typeof item.title === "string" &&
                    item.title.trim().length > 0 &&
                    (item.institution === undefined ||
                        typeof item.institution === "string") &&
                    (item.year === undefined ||
                        (Number.isInteger(Number(item.year)) &&
                            Number(item.year) >= 1900 &&
                            Number(item.year) <= 2100)) &&
                    Object.keys(item).every((key) =>
                        ["title", "institution", "year"].includes(key)
                    )
            )
        ) {
            return "Invalid qualifications. Each qualification needs a title and optional institution/year.";
        }

        body.qualifications = body.qualifications.map((item) => ({
            title: item.title.trim(),
            institution: item.institution?.trim() || "",
            ...(item.year !== undefined ? { year: Number(item.year) } : {}),
        }));
    }

    return null;
};

// CREATE MENTOR PROFILE
export const createMentorProfile = async (req, res) => {
    try {
        const validationError = validateMentorData(req.body);

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        const existingProfile = await MentorProfile.findOne({
            user: req.user._id,
        });

        if (existingProfile) {
            return res.status(409).json({
                success: false,
                message: "Mentor profile already exists",
            });
        }

        const mentorProfile = await MentorProfile.create({
            ...req.body,
            user: req.user._id,
        });

        return res.status(201).json({
            success: true,
            message: "Mentor profile created successfully",
            profile: mentorProfile,
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Mentor profile already exists",
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        console.error("Create Mentor Profile Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

// VIEW OWN MENTOR PROFILE
export const getMyMentorProfile = async (req, res) => {
    try {
        const profile = await MentorProfile.findOne({
            user: req.user._id,
        });

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: "Mentor profile not found",
            });
        }

        return res.status(200).json({
            success: true,
            profile,
        });

    } catch (error) {
        console.error("Get Mentor Profile Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

// UPDATE OWN MENTOR PROFILE
export const updateMyMentorProfile = async (req, res) => {
    try {
        const validationError = validateMentorData(req.body);

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        if (Object.keys(req.body).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update",
            });
        }

        const updatedProfile = await MentorProfile.findOneAndUpdate(
            { user: req.user._id },
            { $set: req.body },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!updatedProfile) {
            return res.status(404).json({
                success: false,
                message: "Mentor profile not found. Create it first.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Mentor profile updated successfully",
            profile: updatedProfile,
        });

    } catch (error) {
        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        console.error("Update Mentor Profile Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
