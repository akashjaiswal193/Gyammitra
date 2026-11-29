import College from "../models/College.js";
import User from "../models/user.js";
import mongoose from "mongoose";

export const createCollege = async (req, res) => {
  try {
    const { name, code, description, location, website } = req.body;

    // Validate required fields
    if (!name || !code || !location) {
      return res.status(400).json({
        success: false,
        message: "Name, code and location are required",
      });
    }

    // Check whether college already exists
    const existingCollege = await College.findOne({
      $or: [
        { name: name.trim() },
        { code: code.trim().toUpperCase() },
      ],
    });

    if (existingCollege) {
      return res.status(409).json({
        success: false,
        message: "College already exists",
      });
    }

    // Create college
    const college = await College.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description,
      location,
      website,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "College created successfully",
      college,
    });

  } catch (error) {
    console.error("Create College Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "College name or code already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const getAllColleges = async (req, res) => {
  try {
    const colleges = await College.find({
      isActive: true,
    })
      .select("-createdBy")
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      count: colleges.length,
      colleges,
    });

  } catch (error) {
    console.error("Get Colleges Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


export const getCollegeById = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid college ID",
      });
    }

    // Find active college
    const college = await College.findOne({
      _id: id,
      isActive: true,
    }).select("-createdBy");

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found",
      });
    }

    return res.status(200).json({
      success: true,
      college,
    });

  } catch (error) {
    console.error("Get College Details Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


export const joinCollege = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate college ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid college ID",
      });
    }

    // Check whether college exists and is active
    const college = await College.findOne({
      _id: id,
      isActive: true,
    });

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found or inactive",
      });
    }

    // Find logged-in user
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Prevent joining the same college twice
    if (user.collegeId) {
      if (user.collegeId.toString() === id) {
        return res.status(409).json({
          success: false,
          message: "You have already joined this college",
        });
      }

      return res.status(409).json({
        success: false,
        message: "You are already associated with another college",
      });
    }

    // Join college
    user.collegeId = college._id;
    user.college = college.name;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Successfully joined college community",
      college: {
        id: college._id,
        name: college.name,
        code: college.code,
      },
    });

  } catch (error) {
    console.error("Join College Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


export const getCollegeStudents = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate college ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid college ID",
      });
    }

    // Check whether college exists and is active
    const college = await College.findOne({
      _id: id,
      isActive: true,
    });

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found or inactive",
      });
    }

    // Pagination
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 10)
    );
    const skip = (page - 1) * limit;

    // Find college students
    const [students, totalStudents] = await Promise.all([
      User.find({
        collegeId: college._id,
        role: "student",
      })
        .select("name email branch year role")
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit),

      User.countDocuments({
        collegeId: college._id,
        role: "student",
      }),
    ]);

    return res.status(200).json({
      success: true,
      college: college.name,
      totalStudents,
      currentPage: page,
      totalPages: Math.ceil(totalStudents / limit),
      students,
    });

  } catch (error) {
    console.error("Get College Students Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
