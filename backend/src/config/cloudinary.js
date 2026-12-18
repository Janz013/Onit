const cloudinary = require('cloudinary').v2;
const env = require('./env');

if (env.cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
} else if (!env.isProduction && env.NODE_ENV !== 'test') {
  console.warn(`[cloudinary] Not configured: uploaded images are saved on this computer in ${env.UPLOAD_DIR} (development only).`);
}

module.exports = cloudinary;
