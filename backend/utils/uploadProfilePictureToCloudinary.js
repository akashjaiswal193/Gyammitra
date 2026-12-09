import cloudinary from "../config/cloudinary.js";

const uploadProfilePictureToCloudinary = (fileBuffer) => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: "GyanMitra/profile-pictures",
                resource_type: "image",
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                resolve(result);
            }
        );

        uploadStream.end(fileBuffer);
    });
};

export default uploadProfilePictureToCloudinary;
