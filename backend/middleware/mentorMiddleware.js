export const mentorOnly = (req, res, next) => {
    if (!req.user || req.user.role !== "mentor") {
        return res.status(403).json({
            success: false,
            message: "Access denied. Mentor privileges required.",
        });
    }

    next();
};
