import multer from 'multer';

/** Keeps the file in memory (max 5 MB, one file). The service checks the real file type. */
export const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
/** For request photos and videos: allows up to 25 MB; photos are limited to 5 MB in the service. */
export const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
});