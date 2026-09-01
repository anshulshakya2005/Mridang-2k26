// Cloudinary utility for frontend image optimization

const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "uyzjt43r";
const CLOUDINARY_BASE_URL = `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload`;

/**
 * Generate optimized Cloudinary URL
 * @param {string} publicId - The public ID of the image in Cloudinary
 * @param {object} options - Transformation options
 * @returns {string} - Optimized Cloudinary URL
 */
export const getCloudinaryUrl = (publicId, options = {}) => {
  const {
    width = 400,
    height = 300,
    crop = "fill",
    format = "auto",
    quality = "auto",
    folder = ""
  } = options;
  
  const transformations = [
    width && `w_${width}`,
    height && `h_${height}`,
    crop && `c_${crop}`,
    format && `f_${format}`,
    quality && `q_${quality}`
  ].filter(Boolean).join(",");
  
  const fullPublicId = folder ? `${folder}/${publicId}` : publicId;
  
  return `${CLOUDINARY_BASE_URL}/${transformations}/v1/${fullPublicId}`;
};

/**
 * Get event poster URL with optimizations
 * @param {string} eventId - Event identifier
 * @returns {string} - Optimized event poster URL
 */
export const getEventPosterUrl = (eventId) => {
  return getCloudinaryUrl(eventId, {
    width: 400,
    height: 300,
    crop: "fill",
    folder: "mridang-events"
  });
};

/**
 * Get responsive event poster URLs for different screen sizes
 * @param {string} eventId - Event identifier
 * @returns {object} - Object with different sized URLs
 */
export const getResponsiveEventPosterUrls = (eventId) => {
  return {
    small: getCloudinaryUrl(eventId, { width: 300, height: 225, folder: "mridang-events" }),
    medium: getCloudinaryUrl(eventId, { width: 400, height: 300, folder: "mridang-events" }),
    large: getCloudinaryUrl(eventId, { width: 600, height: 450, folder: "mridang-events" })
  };
};

/**
 * Get sponsor logo URL with optimizations
 * @param {string} sponsorId - Sponsor identifier
 * @returns {string} - Optimized sponsor logo URL
 */
export const getSponsorLogoUrl = (sponsorId) => {
  return getCloudinaryUrl(sponsorId, {
    width: 200,
    height: 100,
    crop: "fit",
    folder: "mridang-sponsors"
  });
};

/**
 * Get merch product image URL with optimizations
 * @param {string} productId - Product identifier
 * @returns {string} - Optimized product image URL
 */
export const getMerchImageUrl = (productId) => {
  return getCloudinaryUrl(productId, {
    width: 300,
    height: 300,
    crop: "fill",
    folder: "mridang-merch"
  });
};

/**
 * Get team member photo URL with optimizations
 * @param {string} memberId - Member identifier
 * @returns {string} - Optimized member photo URL
 */
export const getTeamMemberPhotoUrl = (memberId) => {
  return getCloudinaryUrl(memberId, {
    width: 200,
    height: 200,
    crop: "fill",
    folder: "mridang-team"
  });
};

export default {
  getCloudinaryUrl,
  getEventPosterUrl,
  getResponsiveEventPosterUrls,
  getSponsorLogoUrl,
  getMerchImageUrl,
  getTeamMemberPhotoUrl
};