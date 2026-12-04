const crypto = require('crypto');

/**
 * Service-to-Folder Mapping & Configuration for Customer Uploads
 * Conforms to docs/CLOUDINARY_PORTAL_GUIDE.md folder hierarchy
 */
const SERVICES = {
  profile: {
    folder: 'adab/profile-images',
    maxBytes: 5 * 1024 * 1024, // 5 MB
    prefix: 'cust',
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  },
  avatar: {
    folder: 'adab/profile-images',
    maxBytes: 5 * 1024 * 1024,
    prefix: 'cust',
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  },
  reviews: {
    folder: 'adab/reviews',
    maxBytes: 10 * 1024 * 1024, // 10 MB
    prefix: 'rev',
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  },
  review: {
    folder: 'adab/reviews',
    maxBytes: 10 * 1024 * 1024,
    prefix: 'rev',
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  },
  returns: {
    folder: 'adab/returns',
    maxBytes: 10 * 1024 * 1024, // 10 MB
    prefix: 'ret',
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  },
  return: {
    folder: 'adab/returns',
    maxBytes: 10 * 1024 * 1024,
    prefix: 'ret',
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  },
  evidence: {
    folder: 'adab/returns',
    maxBytes: 10 * 1024 * 1024,
    prefix: 'ret',
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  },
  support: {
    folder: 'adab/support',
    maxBytes: 10 * 1024 * 1024, // 10 MB
    prefix: 'sup',
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  },
  ticket: {
    folder: 'adab/support',
    maxBytes: 10 * 1024 * 1024,
    prefix: 'sup',
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  }
};

const FOLDER = SERVICES.profile.folder;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB maximum
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/**
 * Validates whether Cloudinary environment variables are configured
 */
function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  const isConfigured = Boolean(
    cloudName &&
    apiKey &&
    apiSecret &&
    !cloudName.startsWith('your_') &&
    !apiKey.startsWith('your_') &&
    !apiSecret.startsWith('your_')
  );

  return {
    cloudName,
    apiKey,
    apiSecret,
    isConfigured
  };
}

/**
 * Generates parameters and SHA-1 signature for direct client-to-Cloudinary upload
 * Supports all customer service types (reviews, profile/avatar, returns, support)
 */
function generateUploadSignature(userId, fileTypeOrOptions, fileSize, serviceType = 'profile', contextId = null) {
  const config = getCloudinaryConfig();
  if (!config.isConfigured) {
    const error = new Error('Cloudinary storage is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Customer-Backend/.env.');
    error.status = 503;
    error.code = 'CLOUDINARY_NOT_CONFIGURED';
    throw error;
  }

  // Handle options object as 2nd parameter
  let fileType = fileTypeOrOptions;
  let size = fileSize;
  let service = serviceType;
  let ctxId = contextId;

  if (fileTypeOrOptions && typeof fileTypeOrOptions === 'object') {
    fileType = fileTypeOrOptions.fileType || fileTypeOrOptions.type;
    size = fileTypeOrOptions.fileSize || fileTypeOrOptions.size;
    service = fileTypeOrOptions.service || serviceType || 'profile';
    ctxId = fileTypeOrOptions.contextId || fileTypeOrOptions.id || contextId;
  }

  const normalizedService = String(service || 'profile').toLowerCase().trim();
  const serviceConfig = SERVICES[normalizedService] || SERVICES.profile;

  // Server-side validation: MIME type
  if (fileType) {
    const normalizedType = String(fileType).toLowerCase().trim();
    if (!serviceConfig.allowedTypes.includes(normalizedType)) {
      const error = new Error(`Invalid file type for ${normalizedService}. Only JPG, JPEG, PNG, and WebP images are allowed.`);
      error.status = 400;
      error.code = 'INVALID_FILE_TYPE';
      throw error;
    }
  }

  // Server-side validation: File size
  if (size) {
    const bytes = Number(size);
    if (isNaN(bytes) || bytes <= 0) {
      const error = new Error('Invalid file size provided.');
      error.status = 400;
      error.code = 'INVALID_FILE_SIZE';
      throw error;
    }
    if (bytes > serviceConfig.maxBytes) {
      const limitMb = Math.round(serviceConfig.maxBytes / (1024 * 1024));
      const error = new Error(`File size exceeds the ${limitMb} MB limit for ${normalizedService}. Please select a smaller photo.`);
      error.status = 400;
      error.code = 'FILE_TOO_LARGE';
      throw error;
    }
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const cleanUser = String(userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36);
  const cleanCtx = ctxId ? `_${String(ctxId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36)}` : '';
  const publicId = `${serviceConfig.prefix}_${cleanUser}${cleanCtx}_${Date.now()}`;

  // Cloudinary signature parameters must be sorted alphabetically by key
  const paramsToSign = {
    folder: serviceConfig.folder,
    public_id: publicId,
    timestamp: timestamp
  };

  const sortedKeys = Object.keys(paramsToSign).sort();
  const serialized = sortedKeys.map(k => `${k}=${paramsToSign[k]}`).join('&');
  const stringToSign = `${serialized}${config.apiSecret}`;

  const signature = crypto.createHash('sha1').update(stringToSign).digest('hex');

  return {
    cloudName: config.cloudName,
    apiKey: config.apiKey,
    timestamp,
    folder: serviceConfig.folder,
    publicId: publicId,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    maxBytes: serviceConfig.maxBytes,
    service: normalizedService,
    allowedFormats: ['jpg', 'jpeg', 'png', 'webp']
  };
}

/**
 * Deletes an image asset from Cloudinary via its REST destroy endpoint
 */
async function deleteCloudinaryAsset(publicId) {
  if (!publicId || typeof publicId !== 'string' || !publicId.trim()) {
    return { success: true, skipped: true };
  }

  const config = getCloudinaryConfig();
  if (!config.isConfigured) {
    console.warn('Skipping Cloudinary asset destroy: credentials not configured in environment.');
    return { success: false, skipped: true, reason: 'CLOUDINARY_NOT_CONFIGURED' };
  }

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const cleanPublicId = publicId.trim();

    const paramsToSign = {
      public_id: cleanPublicId,
      timestamp: timestamp
    };

    const sortedKeys = Object.keys(paramsToSign).sort();
    const serialized = sortedKeys.map(k => `${k}=${paramsToSign[k]}`).join('&');
    const stringToSign = `${serialized}${config.apiSecret}`;
    const signature = crypto.createHash('sha1').update(stringToSign).digest('hex');

    const formData = new URLSearchParams();
    formData.append('public_id', cleanPublicId);
    formData.append('api_key', config.apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('signature', signature);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/destroy`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: formData.toString()
    });

    const data = await response.json();
    const isSuccess = data.result === 'ok' || data.result === 'not found';
    return { success: isSuccess, data };
  } catch (err) {
    console.warn(`Failed to destroy Cloudinary asset "${publicId}":`, err.message);
    return { success: false, error: err.message };
  }
}

module.exports = {
  SERVICES,
  FOLDER,
  MAX_FILE_SIZE,
  ALLOWED_MIME_TYPES,
  getCloudinaryConfig,
  generateUploadSignature,
  deleteCloudinaryAsset
};
