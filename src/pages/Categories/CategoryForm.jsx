import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { FiArrowLeft, FiSave, FiUploadCloud, FiX, FiImage, FiCpu } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../api';
import { uploadAPI } from '../../api/upload'; // Adjust path if needed
import Loader from '../../components/Common/Loader';

const CategoryForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // State for tracking file uploads separately
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Refs for file inputs
  const iconInputRef = useRef(null);
  const imageInputRef = useRef(null);

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    icon: '', // Will store the URL returned from the API
    description: '',
    image: '', // Will store the URL returned from the API
    sortOrder: 0,
    isActive: true,
  });

  useEffect(() => {
    if (id) fetchCategory();
  }, [id]);

  const fetchCategory = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/categories/${id}`);
      const category = response.data.data;
      setFormData({
        name: category.name || '',
        slug: category.slug || '',
        icon: category.icon || '',
        description: category.description || '',
        image: category.image || '',
        sortOrder: category.sortOrder || 0,
        isActive: category.isActive !== undefined ? category.isActive : true,
      });
    } catch (error) {
      toast.error('Failed to fetch category');
      navigate('/categories');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  // Generic upload handler for both Icon and Image
  const handleFileUpload = async (e, fieldName) => {
    const file = e.target.files[0];
    if (!file) return;

    // Optional: Add file validation (size/type) here
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size must be less than 5MB');
      return;
    }

    const setUploading = fieldName === 'icon' ? setUploadingIcon : setUploadingImage;
    setUploading(true);

    try {
      const response = await uploadAPI.uploadSingle(file);
      
      // Assuming the API returns { success: true, data: { url: "https://..." } }
      // Adjust the path `response.data.data.url` based on your actual backend response
      console.log("upload response::",response.data.data.fullUrl)
      const uploadedUrl = response.data.data.fullUrl || response.data.data.filePath;

      if (!uploadedUrl) {
        throw new Error('Upload successful but no URL returned');
      }

      setFormData((prev) => ({ ...prev, [fieldName]: uploadedUrl }));
      toast.success(`${fieldName === 'icon' ? 'Icon' : 'Image'} uploaded successfully`);
      
    } catch (error) {
      console.error('Upload Error:', error);
      toast.error(error.response?.data?.message || 'Failed to upload file');
    } finally {
      setUploading(false);
      // Reset file input so the same file can be selected again if needed
      e.target.value = null; 
    }
  };

  const handleRemoveFile = (fieldName) => {
    setFormData((prev) => ({ ...prev, [fieldName]: '' }));
    if (fieldName === 'icon' && iconInputRef.current) iconInputRef.current.value = null;
    if (fieldName === 'image' && imageInputRef.current) imageInputRef.current.value = null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (uploadingIcon || uploadingImage) {
      toast.error('Please wait for uploads to finish');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        sortOrder: parseInt(formData.sortOrder) || 0,
      };
      if (id) {
        await api.put(`/categories/${id}`, payload);
        toast.success('Category updated successfully');
      } else {
        await api.post('/categories', payload);
        toast.success('Category created successfully');
      }
      navigate('/categories');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          to="/categories"
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition"
        >
          <FiArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h2 className="text-2xl font-bold text-gray-800">
            {id ? 'Edit Category' : 'Add New Category'}
          </h2>
          <p className="text-gray-500">{id ? 'Update category details' : 'Create a new category'}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Category Name *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Slug *
            </label>
            <input
              type="text"
              name="slug"
              value={formData.slug}
              onChange={handleChange}
              placeholder="e.g., women-salon-spa"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              required
            />
          </div>

          {/* ICON UPLOAD */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Icon Image
            </label>
            {formData.icon ? (
              <div className="relative inline-block border rounded-lg p-2 bg-gray-50">
                <img 
                  src={formData.icon} 
                  alt="Category Icon" 
                  className="h-16 w-16 object-contain rounded"
                  onError={(e) => { e.target.src = 'https://via.placeholder.com/64?text=Error'; }}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveFile('icon')}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                >
                  <FiX size={12} />
                </button>
              </div>
            ) : (
              <div 
                onClick={() => iconInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer transition hover:bg-gray-50 ${uploadingIcon ? 'opacity-50 pointer-events-none' : 'border-gray-300'}`}
              >
                {uploadingIcon ? (
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
                ) : (
                  <>
                    <FiCpu className="text-gray-400 text-2xl mb-1" />
                    <span className="text-xs text-gray-500 font-medium">Click to upload icon</span>
                  </>
                )}
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              ref={iconInputRef}
              onChange={(e) => handleFileUpload(e, 'icon')}
              className="hidden"
            />
          </div>

          {/* BANNER IMAGE UPLOAD */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Banner Image
            </label>
            {formData.image ? (
              <div className="relative border rounded-lg overflow-hidden bg-gray-50 inline-block">
                <img 
                  src={formData.image} 
                  alt="Category Banner" 
                  className="h-24 w-full object-cover rounded"
                  onError={(e) => { e.target.src = 'https://via.placeholder.com/300x100?text=Error'; }}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveFile('image')}
                  className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 shadow-sm"
                >
                  <FiX size={14} />
                </button>
              </div>
            ) : (
              <div 
                onClick={() => imageInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer transition hover:bg-gray-50 ${uploadingImage ? 'opacity-50 pointer-events-none' : 'border-gray-300'}`}
              >
                {uploadingImage ? (
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
                ) : (
                  <>
                    <FiUploadCloud className="text-gray-400 text-2xl mb-1" />
                    <span className="text-xs text-gray-500 font-medium">Click to upload banner</span>
                  </>
                )}
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              ref={imageInputRef}
              onChange={(e) => handleFileUpload(e, 'image')}
              className="hidden"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Sort Order
            </label>
            <input
              type="number"
              name="sortOrder"
              value={formData.sortOrder}
              onChange={handleChange}
              min="0"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>

        <div className="mt-6">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Description
          </label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            rows="3"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div className="mt-6 flex items-center">
          <input
            type="checkbox"
            name="isActive"
            checked={formData.isActive}
            onChange={handleChange}
            className="w-4 h-4 text-primary-500 border-gray-300 rounded focus:ring-primary-500"
          />
          <label className="ml-2 text-sm text-gray-700">Active</label>
        </div>

        <div className="mt-6 pt-6 border-t border-gray-200 flex items-center gap-3">
          <button
            type="submit"
            disabled={saving || uploadingIcon || uploadingImage}
            className="px-6 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 transition disabled:opacity-50 flex items-center gap-2"
          >
            <FiSave /> {saving ? 'Saving...' : 'Save Category'}
          </button>
          <Link
            to="/categories"
            className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
};

export default CategoryForm;