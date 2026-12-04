import Resource from "../models/Resource.js";
import College from "../models/College.js";
import cloudinary from "../config/cloudinary.js";
import uploadToCloudinary from "../utils/uploadToCloudinary.js";
import uploadDocumentToCloudinary from "../utils/uploadDocumentToCloudinary.js";

export const uploadVideo = async (req, res) => {
  let uploadedAsset;

  try {
    const {
      title,
      description,
      subject,
      branch,
      year,
      tags,
    } = req.body;

    // Check required fields
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a video to upload",
      });
    }

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Video title is required",
      });
    }

    if (!req.user.collegeId) {
      return res.status(400).json({
        success: false,
        message: "Please join a college before uploading resources",
      });
    }

    // Verify college
    const college = await College.findOne({
      _id: req.user.collegeId,
      isActive: true,
    });

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found or inactive",
      });
    }

    // Upload video to Cloudinary
    uploadedAsset = await uploadToCloudinary(req.file.buffer);

    // Save video details in MongoDB
    const resource = await Resource.create({
      title: title.trim(),
      description,
      resourceType: "video",
      fileUrl: uploadedAsset.secure_url,
      publicId: uploadedAsset.public_id,
      uploadedBy: req.user._id,
      collegeId: college._id,
      subject,
      branch,
      year: year ? Number(year) : undefined,
      tags: tags
        ? (Array.isArray(tags) ? tags : tags.split(","))
            .map((tag) => tag.trim())
            .filter(Boolean)
        : [],
    });

    return res.status(201).json({
      success: true,
      message: "Video uploaded successfully",
      resource,
    });

  } catch (error) {
    // Remove Cloudinary file if database saving fails
    if (uploadedAsset?.public_id) {
      try {
        await cloudinary.uploader.destroy(
          uploadedAsset.public_id,
          { resource_type: "video" }
        );
      } catch (cleanupError) {
        console.error("Cloudinary cleanup error:", cleanupError);
      }
    }

    console.error("Video Upload Error:", error);

    return res.status(500).json({
      success: false,
      message: "Video upload failed",
    });
  }
};


export const uploadPDF = async (req, res) => {
  let uploadedAsset;

  try {
    const {
      title,
      description,
      subject,
      branch,
      year,
      tags,
    } = req.body || {};

    // Check PDF file
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a PDF file",
      });
    }

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "PDF title is required",
      });
    }

    if (!req.user.collegeId) {
      return res.status(400).json({
        success: false,
        message: "Please join a college first",
      });
    }

    // Verify college
    const college = await College.findOne({
      _id: req.user.collegeId,
      isActive: true,
    });

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found or inactive",
      });
    }

    // Upload PDF to Cloudinary
    uploadedAsset = await uploadDocumentToCloudinary(req.file.buffer);

    // Save PDF details in MongoDB
    const resource = await Resource.create({
      title: title.trim(),
      description,
      resourceType: "pdf",
      fileUrl: uploadedAsset.secure_url,
      publicId: uploadedAsset.public_id,
      uploadedBy: req.user._id,
      collegeId: college._id,
      subject,
      branch,
      year: year ? Number(year) : undefined,
      tags: tags
        ? (Array.isArray(tags) ? tags : tags.split(","))
            .map((tag) => tag.trim())
            .filter(Boolean)
        : [],
    });

    return res.status(201).json({
      success: true,
      message: "PDF uploaded successfully",
      resource,
    });

  } catch (error) {
    // Delete uploaded PDF if database saving fails
    if (uploadedAsset?.public_id) {
      try {
        await cloudinary.uploader.destroy(
          uploadedAsset.public_id,
          { resource_type: "raw" }
        );
      } catch (cleanupError) {
        console.error("Cloudinary cleanup error:", cleanupError);
      }
    }

    console.error("PDF Upload Error:", error);

    return res.status(500).json({
      success: false,
      message: "PDF upload failed",
    });
  }
};


export const getResourceById = async (req, res) => {
  try {
    const { id } = req.params;

    // Check college membership
    if (!req.user.collegeId) {
      return res.status(400).json({
        success: false,
        message: "Please join a college first",
      });
    }

    // Verify college
    const college = await College.findOne({
      _id: req.user.collegeId,
      isActive: true,
    });

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found or inactive",
      });
    }

    // Find resource
    const resource = await Resource.findOne({
      _id: id,
      collegeId: college._id,
      isActive: true,
      isApproved: true,
    }).populate("uploadedBy", "name");

    if (!resource) {
      return res.status(404).json({
        success: false,
        message: "Resource not found",
      });
    }

    return res.status(200).json({
      success: true,
      resource,
    });

  } catch (error) {
    console.error("Get Resource Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch resource",
    });
  }
};


export const getCollegeResources = async (req, res) => {
  try {
    const {
      resourceType,
      subject,
      branch,
      year,
      page = 1,
      limit = 10,
    } = req.query;

    if (!req.user.collegeId) {
      return res.status(400).json({
        success: false,
        message: "Please join a college first",
      });
    }

    const college = await College.findOne({
      _id: req.user.collegeId,
      isActive: true,
    });

    if (!college) {
      return res.status(404).json({
        success: false,
        message: "College not found or inactive",
      });
    }

    // Build resource filters
    const filters = {
      collegeId: college._id,
      isActive: true,
      isApproved: true,
    };

    if (resourceType) filters.resourceType = resourceType;
    if (subject) filters.subject = subject;
    if (branch) filters.branch = branch;
    if (year) filters.year = Number(year);

    // Pagination
    const currentPage = Math.max(1, Number(page) || 1);
    const perPage = Math.min(50, Math.max(1, Number(limit) || 10));
    const skip = (currentPage - 1) * perPage;

    // Fetch resources
    const resources = await Resource.find(filters)
      .populate("uploadedBy", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(perPage);

    const totalResources = await Resource.countDocuments(filters);

    return res.status(200).json({
      success: true,
      totalResources,
      currentPage,
      totalPages: Math.ceil(totalResources / perPage),
      resources,
    });

  } catch (error) {
    console.error("Get College Resources Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch college resources",
    });
  }
};


export const updateResource = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      title,
      description,
      subject,
      branch,
      year,
      tags,
    } = req.body || {};

    const resource = await Resource.findOne({
      _id: id,
      collegeId: req.user.collegeId,
      isActive: true,
    });

    if (!resource) {
      return res.status(404).json({
        success: false,
        message: "Resource not found",
      });
    }

    // Only uploader or admin can update
    const isUploader =
      resource.uploadedBy.toString() === req.user._id.toString();

    const isAdmin = req.user.role === "admin";

    if (!isUploader && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this resource",
      });
    }

    // Update only supplied fields
    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Title cannot be empty",
        });
      }
      resource.title = title.trim();
    }

    if (description !== undefined) resource.description = description;
    if (subject !== undefined) resource.subject = subject;
    if (branch !== undefined) resource.branch = branch;

    if (year !== undefined) {
      const parsedYear = Number(year);

      if (!Number.isInteger(parsedYear) || parsedYear < 1 || parsedYear > 6) {
        return res.status(400).json({
          success: false,
          message: "Year must be between 1 and 6",
        });
      }

      resource.year = parsedYear;
    }

    if (tags !== undefined) {
      resource.tags = Array.isArray(tags)
        ? tags.map((tag) => tag.trim()).filter(Boolean)
        : tags.split(",").map((tag) => tag.trim()).filter(Boolean);
    }

    await resource.save();

    return res.status(200).json({
      success: true,
      message: "Resource updated successfully",
      resource,
    });

  } catch (error) {
    console.error("Update Resource Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update resource",
    });
  }
};

export const deleteResource = async (req, res) => {
  try {
    const { id } = req.params;

    const resource = await Resource.findOne({
      _id: id,
      collegeId: req.user.collegeId,
      isActive: true,
    });

    if (!resource) {
      return res.status(404).json({
        success: false,
        message: "Resource not found",
      });
    }

    const isUploader =
      resource.uploadedBy.toString() === req.user._id.toString();

    const isAdmin = req.user.role === "admin";

    if (!isUploader && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this resource",
      });
    }

    const resourceType =
      resource.resourceType === "video" ? "video" : "raw";

    await cloudinary.uploader.destroy(resource.publicId, {
      resource_type: resourceType,
    });

    await Resource.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: "Resource deleted successfully",
    });
  } catch (error) {
    console.error("Delete Resource Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete resource",
    });
  }
};

export const approveResource = async (req, res) => {
  try {
    const { id } = req.params;

    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admins can approve resources",
      });
    }

    const resource = await Resource.findById(id);

    if (!resource || !resource.isActive) {
      return res.status(404).json({
        success: false,
        message: "Resource not found",
      });
    }

    if (resource.isApproved) {
      return res.status(400).json({
        success: false,
        message: "Resource is already approved",
      });
    }

    resource.isApproved = true;

    await resource.save();

    return res.status(200).json({
      success: true,
      message: "Resource approved successfully",
      resource,
    });

  } catch (error) {
    console.error("Approve Resource Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to approve resource",
    });
  }
};

export const rejectResource = async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body || {};

    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admins can reject resources",
      });
    }

    if (!rejectionReason || !rejectionReason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required",
      });
    }

    const resource = await Resource.findById(id);

    if (!resource || !resource.isActive) {
      return res.status(404).json({
        success: false,
        message: "Resource not found",
      });
    }

    if (resource.isApproved) {
      return res.status(400).json({
        success: false,
        message: "Approved resources cannot be rejected",
      });
    }

    resource.isApproved = false;
    resource.rejectionReason = rejectionReason.trim();

    await resource.save();

    return res.status(200).json({
      success: true,
      message: "Resource rejected successfully",
      resource,
    });
  } catch (error) {
    console.error("Reject Resource Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reject resource",
    });
  }
};