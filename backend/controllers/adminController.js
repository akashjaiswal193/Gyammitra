import User from "../models/User.js";
import College from "../models/College.js";
import Resource from "../models/Resource.js";
import MentorProfile from "../models/MentorProfile.js";

export const getAllUsers = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admins can access users",
      });
    }

    const { role, search, page = 1, limit = 10 } = req.query;

    const filters = {};

    if (role) {
      filters.role = role;
    }

    if (search) {
      filters.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const currentPage = Math.max(1, Number(page) || 1);
    const perPage = Math.min(50, Math.max(1, Number(limit) || 10));

    const users = await User.find(filters)
      .select("-password")
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * perPage)
      .limit(perPage);

    const totalUsers = await User.countDocuments(filters);

    return res.status(200).json({
      success: true,
      totalUsers,
      currentPage,
      totalPages: Math.ceil(totalUsers / perPage),
      users,
    });
  } catch (error) {
    console.error("Get All Users Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch users",
    });
  }
};

export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admins can access user details",
      });
    }

    const user = await User.findById(id)
      .select("-password")
      .populate("collegeId", "name code");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Get User Details Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch user details",
    });
  }
};

export const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body || {};

    const allowedRoles = ["student", "mentor", "admin"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role",
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own role",
      });
    }

    user.role = role;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "User role updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Update User Role Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update user role",
    });
  }
};

export const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body || {};

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false",
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot deactivate your own account",
      });
    }

    user.isActive = isActive;
    await user.save();

    return res.status(200).json({
      success: true,
      message: isActive
        ? "User account activated successfully"
        : "User account deactivated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error("Update User Status Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update user status",
    });
  }
};

export const getAllCollegesAdmin = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admins can access college management",
      });
    }

    const { search, isVerified, isActive } = req.query;

    const filter = {};

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { code: { $regex: search, $options: "i" } },
      ];
    }

    if (isVerified !== undefined) {
      filter.isVerified = isVerified === "true";
    }

    if (isActive !== undefined) {
      filter.isActive = isActive === "true";
    }

    const colleges = await College.find(filter)
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: colleges.length,
      colleges,
    });

  } catch (error) {
    console.error("Admin Get Colleges Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch colleges",
    });
  }
};

export const updateCollegeVerification = async (req, res) => {
  try {
    const { id } = req.params;
    const { isVerified } = req.body || {};

    if (typeof isVerified !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isVerified must be true or false",
      });
    }

    const college = await College.findById(id);

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

    college.isVerified = isVerified;
    await college.save();

    return res.status(200).json({
      success: true,
      message: isVerified
        ? "College verified successfully"
        : "College verification removed successfully",
      college,
    });

  } catch (error) {
    console.error("Update College Verification Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update college verification",
    });
  }
};

export const updateCollegeStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body || {};

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false",
      });
    }

    const college = await College.findById(id);

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

    college.isActive = isActive;
    await college.save();

    return res.status(200).json({
      success: true,
      message: isActive
        ? "College activated successfully"
        : "College deactivated successfully",
      college,
    });

  } catch (error) {
    console.error("Update College Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update college status",
    });
  }
};

export const getAdminDashboardStats = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admins can access dashboard statistics",
      });
    }

    const [
      totalUsers,
      totalStudents,
      totalMentors,
      totalAdmins,
      activeUsers,
      inactiveUsers,

      totalColleges,
      verifiedColleges,
      unverifiedColleges,
      activeColleges,
      inactiveColleges,

      totalResources,
      approvedResources,
      pendingResources,
      rejectedResources,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "student" }),
      User.countDocuments({ role: "mentor" }),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: false }),

      College.countDocuments(),
      College.countDocuments({ isVerified: true }),
      College.countDocuments({ isVerified: false }),
      College.countDocuments({ isActive: true }),
      College.countDocuments({ isActive: false }),

      Resource.countDocuments(),
      Resource.countDocuments({ isApproved: true }),
      Resource.countDocuments({
        isApproved: false,
        rejectionReason: "",
        isActive: true,
      }),
      Resource.countDocuments({
        rejectionReason: { $ne: "" },
      }),
    ]);

    return res.status(200).json({
      success: true,
      statistics: {
        users: {
          total: totalUsers,
          students: totalStudents,
          mentors: totalMentors,
          admins: totalAdmins,
          active: activeUsers,
          inactive: inactiveUsers,
        },
        colleges: {
          total: totalColleges,
          verified: verifiedColleges,
          unverified: unverifiedColleges,
          active: activeColleges,
          inactive: inactiveColleges,
        },
        resources: {
          total: totalResources,
          approved: approvedResources,
          pending: pendingResources,
          rejected: rejectedResources,
        },
      },
    });

  } catch (error) {
    console.error("Admin Dashboard Stats Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard statistics",
    });
  }
};


export const getMentorProfilesForVerification = async (req, res) => {
    try {
        const { status = "pending" } = req.query;

        const allowedStatuses = ["pending", "verified", "rejected", "all"];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid verification status",
            });
        }

        const filter = status === "all"
            ? {}
            : { verificationStatus: status };

        const profiles = await MentorProfile.find(filter)
            .populate("user", "name email role college branch year")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: profiles.length,
            profiles,
        });

    } catch (error) {
        console.error("Get Mentor Profiles Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch mentor profiles",
        });
    }
};


export const updateMentorVerificationStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { verificationStatus, rejectionReason } = req.body || {};

        if (!["verified", "rejected", "pending"].includes(verificationStatus)) {
            return res.status(400).json({
                success: false,
                message: "Status must be verified, rejected or pending",
            });
        }

        if (verificationStatus === "rejected") {
            if (
                typeof rejectionReason !== "string" ||
                !rejectionReason.trim() ||
                rejectionReason.trim().length > 500
            ) {
                return res.status(400).json({
                    success: false,
                    message: "A rejection reason is required (maximum 500 characters)",
                });
            }
        }

        const profile = await MentorProfile.findById(id);

        if (!profile) {
            return res.status(404).json({
                success: false,
                message: "Mentor profile not found",
            });
        }

        profile.verificationStatus = verificationStatus;

        if (verificationStatus === "verified") {
            profile.verifiedAt = new Date();
            profile.verifiedBy = req.user._id;
            profile.rejectionReason = "";
        } else {
            profile.verifiedAt = null;
            profile.verifiedBy = null;

            profile.rejectionReason =
                verificationStatus === "rejected"
                    ? rejectionReason.trim()
                    : "";
            
            // A pending or rejected mentor cannot accept mentees
            profile.isAcceptingMentees = false;
        }

        await profile.save();

        return res.status(200).json({
            success: true,
            message: `Mentor profile ${verificationStatus} successfully`,
            profile,
        });

    } catch (error) {
        console.error("Mentor Verification Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update mentor verification",
        });
    }
};
