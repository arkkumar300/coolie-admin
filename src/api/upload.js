// src/api/upload.js
import api from './index';

export const uploadAPI = {
  // Expects a single File object
  uploadSingle: (file) => {
    const formData = new FormData();
    formData.append('file', file); // 'file' must match the multer field name on the backend

    return api.post('/upload/single', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  // NEW: Get signed URL for viewing an image
  getSignedUrl: (path) => {
    return api.post(`/upload/signed-read?path=${path}`);
  },
};



export default uploadAPI;