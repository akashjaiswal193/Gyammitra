import mongoose from "mongoose";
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

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid resource ID",
            });
        }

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

        const resource = await Resource.findOneAndUpdate(
            {
                _id: id,
                collegeId: college._id,
                isActive: true,
                isApproved: true,
            },
            {
                $inc: { viewCount: 1 },
            },
            {
                new: true,
            }
        )
        .populate("uploadedBy", "name profilePicture.url")
        .populate("ratings.user", "name");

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
            tag,
            q,
            sortBy = "newest",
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

        const filters = {
            collegeId: college._id,
            isActive: true,
            isApproved: true,
        };

        const allowedTypes = ["video", "pdf", "notes", "document"];

        if (resourceType) {
            if (!allowedTypes.includes(resourceType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid resource type",
                });
            }

            filters.resourceType = resourceType;
        }

        if (subject) filters.subject = subject.trim();
        if (branch) filters.branch = branch.trim();

        if (year !== undefined) {
            const parsedYear = Number(year);

            if (!Number.isInteger(parsedYear) || parsedYear < 1 || parsedYear > 6) {
                return res.status(400).json({
                    success: false,
                    message: "Year must be between 1 and 6",
                });
            }

            filters.year = parsedYear;
        }

        if (tag) {
            filters.tags = tag.trim();
        }

        // Safe text search
        if (q && q.trim()) {
            const escapedQuery = q.trim().replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );

            const searchRegex = new RegExp(escapedQuery, "i");

            filters.$or = [
                { title: searchRegex },
                { description: searchRegex },
                { subject: searchRegex },
                { tags: searchRegex },
            ];
        }

        // Allowed sorting options
        const sortingOptions = {
            newest: { createdAt: -1 },
            oldest: { createdAt: 1 },
            mostViewed: { viewCount: -1, createdAt: -1 },
            highestRated: { averageRating: -1, ratingCount: -1 },
            title: { title: 1 },
        };

        if (!sortingOptions[sortBy]) {
            return res.status(400).json({
                success: false,
                message: "Invalid sort option",
                allowedSortOptions: Object.keys(sortingOptions),
            });
        }

        const currentPage = Math.max(1, parseInt(page, 10) || 1);
        const perPage = Math.min(
            50,
            Math.max(1, parseInt(limit, 10) || 10)
        );

        const skip = (currentPage - 1) * perPage;

        const [resources, totalResources] = await Promise.all([
            Resource.find(filters)
                .populate("uploadedBy", "name profilePicture.url")
                .populate("ratings.user", "name")
                .sort(sortingOptions[sortBy])
                .skip(skip)
                .limit(perPage),

            Resource.countDocuments(filters),
        ]);

        return res.status(200).json({
            success: true,
            totalResources,
            currentPage,
            totalPages: Math.ceil(totalResources / perPage),
            filters: {
                resourceType: resourceType || null,
                subject: subject || null,
                branch: branch || null,
                year: year || null,
                tag: tag || null,
                search: q || null,
                sortBy,
            },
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


const findAccessibleResource = async (req, resourceId) => {
    if (!mongoose.isValidObjectId(resourceId)) {
        return {
            status: 400,
            message: "Invalid resource ID",
        };
    }

    if (!req.user.collegeId) {
        return {
            status: 400,
            message: "Please join a college first",
        };
    }

    const college = await College.findOne({
        _id: req.user.collegeId,
        isActive: true,
    }).select("_id");

    if (!college) {
        return {
            status: 404,
            message: "College not found or inactive",
        };
    }

    const resource = await Resource.findOne({
        _id: resourceId,
        collegeId: college._id,
        isActive: true,
        isApproved: true,
    });

    if (!resource) {
        return {
            status: 404,
            message: "Resource not found",
        };
    }

    return { resource };
};

// SAVE OR REMOVE A BOOKMARK
export const toggleResourceBookmark = async (req, res) => {
    try {
        const result = await findAccessibleResource(
            req,
            req.params.id
        );

        if (result.status) {
            return res.status(result.status).json({
                success: false,
                message: result.message,
            });
        }

        const { resource } = result;
        const userId = req.user._id.toString();

        const alreadyBookmarked = resource.bookmarkedBy.some(
            (id) => id.toString() === userId
        );

        if (alreadyBookmarked) {
            resource.bookmarkedBy.pull(req.user._id);
        } else {
            resource.bookmarkedBy.addToSet(req.user._id);
        }

        await resource.save();

        return res.status(200).json({
            success: true,
            isBookmarked: !alreadyBookmarked,
            bookmarksCount: resource.bookmarkedBy.length,
            message: alreadyBookmarked
                ? "Resource removed from bookmarks"
                : "Resource bookmarked successfully",
        });

    } catch (error) {
        console.error("Resource Bookmark Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update bookmark",
        });
    }
};

// VIEW MY BOOKMARKED RESOURCES
export const getMyBookmarkedResources = async (req, res) => {
    try {
        if (!req.user.collegeId) {
            return res.status(400).json({
                success: false,
                message: "Please join a college first",
            });
        }

        const college = await College.findOne({
            _id: req.user.collegeId,
            isActive: true,
        }).select("_id");

        if (!college) {
            return res.status(404).json({
                success: false,
                message: "College not found or inactive",
            });
        }

        const page = Math.max(
            1,
            parseInt(req.query.page, 10) || 1
        );

        const limit = Math.min(
            50,
            Math.max(1, parseInt(req.query.limit, 10) || 10)
        );

        const filter = {
            collegeId: college._id,
            isActive: true,
            isApproved: true,
            bookmarkedBy: req.user._id,
        };

        const [resources, totalResources] = await Promise.all([
            Resource.find(filter)
                .populate("uploadedBy", "name")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),

            Resource.countDocuments(filter),
        ]);

        return res.status(200).json({
            success: true,
            totalResources,
            currentPage: page,
            totalPages: Math.ceil(totalResources / limit),
            resources,
        });

    } catch (error) {
        console.error("Get Bookmarked Resources Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch bookmarked resources",
        });
    }
};

// RATE A RESOURCE AND PROVIDE FEEDBACK
export const rateResource = async (req, res) => {
    try {
        const result = await findAccessibleResource(
            req,
            req.params.id
        );

        if (result.status) {
            return res.status(result.status).json({
                success: false,
                message: result.message,
            });
        }

        const { rating, feedback = "" } = req.body || {};

        const allowedFields = ["rating", "feedback"];
        const invalidFields = Object.keys(req.body || {}).filter(
            (field) => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid rating fields",
            });
        }

        const parsedRating = Number(rating);

        if (
            !Number.isInteger(parsedRating) ||
            parsedRating < 1 ||
            parsedRating > 5
        ) {
            return res.status(400).json({
                success: false,
                message: "Rating must be a whole number between 1 and 5",
            });
        }

        if (
            typeof feedback !== "string" ||
            feedback.trim().length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "Feedback must be a string of maximum 1000 characters",
            });
        }

        const resource = result.resource;

        // One rating per user. A repeat request updates the old rating.
        const existingRating = resource.ratings.find(
            (item) =>
                item.user.toString() === req.user._id.toString()
        );

        if (existingRating) {
            existingRating.rating = parsedRating;
            existingRating.feedback = feedback.trim();
            existingRating.createdAt = new Date();
        } else {
            resource.ratings.push({
                user: req.user._id,
                rating: parsedRating,
                feedback: feedback.trim(),
            });
        }

        const totalRating = resource.ratings.reduce(
            (sum, item) => sum + item.rating,
            0
        );

        resource.ratingCount = resource.ratings.length;

        resource.averageRating = Number(
            (totalRating / resource.ratingCount).toFixed(1)
        );

        await resource.save();

        return res.status(200).json({
            success: true,
            message: "Resource rating submitted successfully",
            averageRating: resource.averageRating,
            ratingCount: resource.ratingCount,
        });

    } catch (error) {
        console.error("Rate Resource Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to submit resource rating",
        });
    }
};
