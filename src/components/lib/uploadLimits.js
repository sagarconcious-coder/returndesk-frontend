// Per-type upload caps — keep in sync with ALLOWED_TYPES in the backend's uploads.service.js
const MB = 1024 * 1024;

export const maxUploadSize = (type = "") => {
  if (type.startsWith("image/")) return 2 * MB;
  if (type.startsWith("video/")) return 10 * MB;
  return 5 * MB; // PDF, voice notes
};

export const isTooLarge = (file) => file.size > maxUploadSize(file.type);

export const tooLargeMessage = (file) => `${file.name} is larger than ${maxUploadSize(file.type) / MB} MB`;

export const UPLOAD_LIMITS_TEXT = "Photos 2 MB · PDF 5 MB · Video 10 MB";
