const cloudinary = require('../config/cloudinary');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

/** Stream an in-memory image to Cloudinary. Returns { url, publicId }. */
function uploadImage(file, subfolder) {
  if (!env.cloudinaryConfigured) {
    return Promise.reject(new ApiError(503, 'Image uploads are not configured yet (Cloudinary keys missing)'));
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${env.CLOUDINARY_FOLDER}/${subfolder}`,
        resource_type: 'image',
        // Keep originals reasonable and strip metadata (GPS etc.).
        transformation: [{ width: 2400, height: 2400, crop: 'limit', quality: 'auto' }],
      },
      (err, result) => {
        if (err) return reject(new ApiError(502, 'Image upload failed. Please try again.'));
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(file.buffer);
  });
}

/** Best-effort delete; a failure only leaves an orphan file in Cloudinary. */
async function deleteImage(publicId) {
  if (!publicId || !env.cloudinaryConfigured) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error('[cloudinary] delete failed:', publicId, err.message);
  }
}

module.exports = { uploadImage, deleteImage };
