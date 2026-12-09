import User from "../models/User.js";
import bcrypt from "bcryptjs";
import generateToken from "../utils/generateToken.js";

export const registerUser = async (req, res) => {
  try {
    const { name, email, password, college, branch, year } = req.body;

    // Validate required fields
    if (!name || !email || !password || !college || !branch || year === undefined) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Validate academic year
    if (!Number.isInteger(Number(year)) || Number(year) < 1 || Number(year) > 6) {
      return res.status(400).json({
        success: false,
        message: "Year must be between 1 and 6",
      });
    }

    // Normalize email
    const normalizedEmail = email.trim().toLowerCase();

    // Check existing user
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const newUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      college: college.trim(),
      branch: branch.trim(),
      year: Number(year),
    });

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
      },
    });

  } catch (error) {
    console.error("Registration Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // Find user
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Check account status
    if (!user.isActive) {
      return res.status(403).json({
      success: false,
      message: "Your account has been deactivated. Please contact the administrator.",
      });
    }

    // Verify password
    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Generate JWT and set cookie
    generateToken(user._id, res);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        college: user.college,
        branch: user.branch,
        year: user.year,
      },
    });

  } catch (error) {
    console.error("Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const getCurrentUser = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: req.user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const logoutUser = async (req, res) => {
  try {
    res.clearCookie("jwt", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });

  } catch (error) {
    console.error("Logout Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


export const updateCurrentUser = async (req, res) => {
    try {
        const allowedFields = [
            "name",
            "bio",
            "branch",
            "year",
            "skills",
            "interests",
            "socialLinks",
        ];

        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Invalid request body",
            });
        }

        // Reject fields that ordinary users cannot change
        const invalidFields = Object.keys(req.body).filter(
            (field) => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Some fields cannot be updated",
                fields: invalidFields,
            });
        }

        const updates = {};

        // Name
        if (req.body.name !== undefined) {
            if (typeof req.body.name !== "string" || !req.body.name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Valid name is required",
                });
            }
            updates.name = req.body.name.trim();
        }

        // Bio
        if (req.body.bio !== undefined) {
            if (typeof req.body.bio !== "string" || req.body.bio.length > 500) {
                return res.status(400).json({
                    success: false,
                    message: "Bio must be a string with maximum 500 characters",
                });
            }
            updates.bio = req.body.bio.trim();
        }

        // Branch
        if (req.body.branch !== undefined) {
            if (typeof req.body.branch !== "string" || !req.body.branch.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Valid branch is required",
                });
            }
            updates.branch = req.body.branch.trim();
        }

        // Academic year
        if (req.body.year !== undefined) {
            const year = Number(req.body.year);

            if (!Number.isInteger(year) || year < 1 || year > 6) {
                return res.status(400).json({
                    success: false,
                    message: "Year must be between 1 and 6",
                });
            }
            updates.year = year;
        }

        // Skills and interests
        for (const field of ["skills", "interests"]) {
            if (req.body[field] !== undefined) {
                if (
                    !Array.isArray(req.body[field]) ||
                    !req.body[field].every((item) => typeof item === "string")
                ) {
                    return res.status(400).json({
                        success: false,
                        message: `${field} must be an array of strings`,
                    });
                }

                updates[field] = req.body[field]
                    .map((item) => item.trim())
                    .filter(Boolean);
            }
        }

        // Social links
        if (req.body.socialLinks !== undefined) {
            const links = req.body.socialLinks;
            const allowedLinks = ["linkedin", "github", "portfolio"];

            if (!links || typeof links !== "object" || Array.isArray(links)) {
                return res.status(400).json({
                    success: false,
                    message: "Social links must be an object",
                });
            }

            const invalidLinks = Object.keys(links).filter(
                (key) => !allowedLinks.includes(key)
            );

            if (invalidLinks.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid social link fields",
                });
            }

            updates.socialLinks = {
                linkedin: req.user.socialLinks?.linkedin || "",
                github: req.user.socialLinks?.github || "",
                portfolio: req.user.socialLinks?.portfolio || "",
            };

            for (const key of Object.keys(links)) {
                if (typeof links[key] !== "string") {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid ${key} link`,
                    });
                }

                updates.socialLinks[key] = links[key].trim();
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No profile fields provided for update",
            });
        }

        const updatedUser = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updates },
            {
                new: true,
                runValidators: true,
            }
        ).select("-password");

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            user: updatedUser,
        });

    } catch (error) {
        console.error("Profile Update Error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
