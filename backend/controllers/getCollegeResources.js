export const getCollegeResources = async (req, res) => {
  try {
    const { resourceType, subject, branch, year, page = 1, limit = 10 } = req.query;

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

    // Build filters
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
    const currentPage = Math.max(1, Number(page));
    const perPage = Math.min(50, Math.max(1, Number(limit)));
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

export default getCollegeResources;