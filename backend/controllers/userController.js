import User from "../models/User.js";
import cloudinary from "../config/cloudinary.js";
import uploadProfilePictureToCloudinary from "../utils/uploadProfilePictureToCloudinary.js";
import mongoose from "mongoose";

export const getPublicUserProfile = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate MongoDB ObjectId
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        // Find only active users
        // Return public fields only
        const user = await User.findOne({
            _id: id,
            isActive: true,
        }).select(
            "name college branch year bio profilePicture.url skills interests socialLinks"
        ).lean();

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
        console.error("Public Profile Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};


export const uploadMyProfilePicture = async (req, res) => {
    let uploadedAsset;

    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select a profile picture",
            });
        }

        // Upload the new image first
        uploadedAsset = await uploadProfilePictureToCloudinary(
            req.file.buffer
        );

        // Keep the previous image ID for cleanup
        const oldPublicId = req.user.profilePicture?.publicId;

        // Update the logged-in user's profile
        const updatedUser = await User.findByIdAndUpdate(
            req.user._id,
            {
                $set: {
                    "profilePicture.url": uploadedAsset.secure_url,
                    "profilePicture.publicId": uploadedAsset.public_id,
                },
            },
            {
                new: true,
                runValidators: true,
            }
        ).select("-password");

        if (!updatedUser) {
            await cloudinary.uploader.destroy(
                uploadedAsset.public_id,
                { resource_type: "image" }
            );

            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        // Delete the old image only after database update succeeds
        if (oldPublicId && oldPublicId !== uploadedAsset.public_id) {
            try {
                await cloudinary.uploader.destroy(
                    oldPublicId,
                    { resource_type: "image" }
                );
            } catch (cleanupError) {
                console.error("Old profile picture cleanup error:", cleanupError);
            }
        }

        return res.status(200).json({
            success: true,
            message: "Profile picture updated successfully",
            user: updatedUser,
        });

    } catch (error) {
        // Remove newly uploaded image if the database update fails
        if (uploadedAsset?.public_id) {
            try {
                await cloudinary.uploader.destroy(
                    uploadedAsset.public_id,
                    { resource_type: "image" }
                );
            } catch (cleanupError) {
                console.error("New image cleanup error:", cleanupError);
            }
        }

        console.error("Profile Picture Upload Error:", error);

        return res.status(500).json({
            success: false,
            message: "Profile picture upload failed",
        });
    }
};
