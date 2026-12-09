import multer from "multer";

// Store uploaded file in memeoory

const storage = multer.memoryStorage();

// Allow only video files

const fileFilter = (req, file, cb) =>{
    if (file.mimetype.startsWith("video/")){
        cb(null, true);
    } else {
        cb(new Error("Only video files are allowed"), false);
    }
};

// Configure Mutler

const  upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 100 * 1024 * 1024, // Maximum 100 MB
    },
});

export default upload;