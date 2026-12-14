import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  FiArrowLeft, FiSave, FiX, FiUploadCloud, FiCode, FiEdit3,
  FiPlus, FiTrash2, FiDollarSign, FiList
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../api';
import { uploadAPI } from '../../api/upload';
import Loader from '../../components/Common/Loader';
import SignedImage from '../../components/SignedImage';

const ServiceForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const imageInputRef = useRef(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [categories, setCategories] = useState([]);

  const [editorMode, setEditorMode] = useState('visual');
  const [metadataJson, setMetadataJson] = useState('');

  // Toggles for complex pricing
  const [hasGenderPrice, setHasGenderPrice] = useState(false);
  const [hasPerSqftPrice, setHasPerSqftPrice] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    description: '',
    basePrice: '',
    duration: '',
    categoryId: '',
    image: '',
    isActive: true,
    metadata: {
      formFields: [],
      priceCalculation: { type: 'fixed' },
    },
  });

  useEffect(() => {
    fetchCategories();
    if (id) fetchService();
  }, [id]);

  const syncJson = (meta) => setMetadataJson(JSON.stringify(meta, null, 2));

  const fetchCategories = async () => {
    try {
      const res = await api.get('/categories');
      setCategories(res.data?.data || []);
    } catch {
      toast.error('Failed to fetch categories');
    }
  };

  const fetchService = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/services/${id}`);
      const service = res.data?.data;

      if (!service) throw new Error('Service not found');

      const loadedMetadata = service.metadata || {
        formFields: [],
        priceCalculation: { type: 'fixed' },
      };

      setFormData({
        name: service.name || '',
        slug: service.slug || '',
        description: service.description || '',
        basePrice: service.basePrice ?? '',
        duration: service.duration ?? '',
        categoryId: service.categoryId || '',
        image: service.image || '',
        isActive: service.isActive !== undefined ? service.isActive : true,
        metadata: loadedMetadata,
      });

      const calc = loadedMetadata.priceCalculation;
      if (calc?.type === 'conditional') {
        if (calc.cases?.Hourly?.type === 'hourly_gender' || calc.cases?.Daily?.type === 'daily_gender') {
          setHasGenderPrice(true);
        }
        if (calc.cases?.['Area (sq ft)']?.type === 'per_sqft_gender') {
          setHasPerSqftPrice(true);
        }
      } else if (calc?.type === 'hourly_gender' || calc?.type === 'daily_gender') {
        setHasGenderPrice(true);
      } else if (calc?.type === 'per_sqft' || calc?.type === 'per_sqft_from_option') {
        setHasPerSqftPrice(true);
      }

      syncJson(loadedMetadata);
    } catch {
      toast.error('Failed to fetch service');
      navigate('/services');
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

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error('Max 5MB');

    setUploadingImage(true);
    try {
      const response = await uploadAPI.uploadSingle(file);
      console.log("imageResponse::",response)
      const uploadedUrl = response.data.data.fullUrl || response.data.data.path;
      if (!uploadedUrl) throw new Error('No URL returned');
      setFormData((prev) => ({ ...prev, image: uploadedUrl }));
      toast.success('Image uploaded');
    } catch (error) {
      console.log("error:",error)
      toast.error(error.response?.data?.message || 'Upload failed');
    } finally {
      setUploadingImage(false);
      e.target.value = null;
    }
  };

  const handleJsonChange = (e) => {
    const val = e.target.value;
    setMetadataJson(val);
    try {
      const parsed = JSON.parse(val);
      setFormData((prev) => ({ ...prev, metadata: parsed }));
    } catch { /* ignore */ }
  };

  // ── Metadata helpers ──
  const updateMetadata = (newMetadata) => {
    setFormData((prev) => ({ ...prev, metadata: newMetadata }));
    syncJson(newMetadata);
  };

  const addFormField = () => {
    const newField = {
      key: '',
      label: '',
      type: 'text',
      required: false,
      multiple: false,
      options: [],
    };
    updateMetadata({
      ...formData.metadata,
      formFields: [...formData.metadata.formFields, newField],
    });
  };

  const updateFormField = (index, field, value) => {
    const fields = [...formData.metadata.formFields];
    fields[index] = { ...fields[index], [field]: value };
    updateMetadata({ ...formData.metadata, formFields: fields });
  };

  const removeFormField = (index) => {
    const fields = formData.metadata.formFields.filter((_, i) => i !== index);
    updateMetadata({ ...formData.metadata, formFields: fields });
  };

  const addSelectOption = (fieldIndex) => {
    const fields = [...formData.metadata.formFields];
    fields[fieldIndex].options = [
      ...(fields[fieldIndex].options || []),
      { value: '', price: 0 },
    ];
    updateMetadata({ ...formData.metadata, formFields: fields });
  };

  const updateSelectOption = (fieldIndex, optionIndex, key, val) => {
    const fields = [...formData.metadata.formFields];
    fields[fieldIndex].options[optionIndex][key] = val;
    updateMetadata({ ...formData.metadata, formFields: fields });
  };

  const removeSelectOption = (fieldIndex, optionIndex) => {
    const fields = [...formData.metadata.formFields];
    fields[fieldIndex].options = fields[fieldIndex].options.filter(
      (_, i) => i !== optionIndex,
    );
    updateMetadata({ ...formData.metadata, formFields: fields });
  };

  // ── Complex pricing auto-generation ──
  const applyComplexPricing = () => {
    let newFields = [...formData.metadata.formFields];
    let newCalc = { ...formData.metadata.priceCalculation };

    if (hasGenderPrice) {
      if (!newFields.find((f) => f.key === 'workerGender')) {
        newFields.push({
          key: 'workerGender',
          label: 'Worker Gender',
          type: 'select',
          required: true,
          options: [
            { value: 'Male', price: 0 },
            { value: 'Female', price: 0 },
          ],
        });
      }

      if (!newFields.find((f) => f.key === 'billingBasis')) {
        newFields.push({
          key: 'billingBasis',
          label: 'Billing Basis',
          type: 'select',
          required: true,
          options: [
            { value: 'Hourly', price: 0 },
            { value: 'Daily', price: 0 },
          ],
        });
      }

      if (!newFields.find((f) => f.key === 'workerHours'))
        newFields.push({ key: 'workerHours', label: 'No. of Hours', type: 'number' });
      if (!newFields.find((f) => f.key === 'workerDays'))
        newFields.push({ key: 'workerDays', label: 'No. of Days', type: 'number' });

      newCalc = {
        type: 'conditional',
        field: 'billingBasis',
        cases: {
          Hourly: {
            type: 'hourly_gender',
            rates: { male: 150, female: 125 },
            hoursField: 'workerHours',
          },
          Daily: {
            type: 'daily_gender',
            rates: { male: 1500, female: 1000 },
            daysField: 'workerDays',
          },
        },
      };
    }

    if (hasPerSqftPrice) {
      if (!newFields.find((f) => f.key === 'area')) {
        newFields.push({ key: 'area', label: 'Area (sq ft)', type: 'number' });
      }

      if (hasGenderPrice) {
        newCalc = {
          type: 'conditional',
          field: 'billingBasis',
          cases: {
            'Area (sq ft)': {
              type: 'per_sqft_gender',
              rates: { male: 35, female: 30 },
              areaField: 'area',
            },
            Hourly: {
              type: 'hourly_gender',
              rates: { male: 180, female: 150 },
              hoursField: 'workerHours',
            },
            Daily: {
              type: 'daily_gender',
              rates: { male: 1200, female: 1000 },
              daysField: 'workerDays',
            },
          },
        };
        const basisField = newFields.find((f) => f.key === 'billingBasis');
        if (basisField && !basisField.options.find((o) => o.value === 'Area (sq ft)')) {
          basisField.options.unshift({ value: 'Area (sq ft)', price: 0 });
        }
      } else {
        newCalc = { type: 'per_sqft', rate: 35, areaField: 'area' };
      }
    }

    updateMetadata({ formFields: newFields, priceCalculation: newCalc });
    toast.success('Pricing rules and fields injected!');
  };

  // ── Submit ──
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.slug.trim() || !formData.categoryId) {
      return toast.error('Name, Slug, and Category are required');
    }

    let finalMetadata = formData.metadata;
    if (editorMode === 'json') {
      try {
        finalMetadata = JSON.parse(metadataJson);
      } catch {
        return toast.error('Invalid JSON. Please fix before saving.');
      }
    }

    setSaving(true);
    try {
      const payload = {
        name: formData.name.trim(),
        slug: formData.slug.trim(),
        description: formData.description.trim(),
        categoryId: Number(formData.categoryId),
        basePrice: parseFloat(formData.basePrice) || 0,
        duration: formData.duration ? parseInt(formData.duration, 10) : null,
        image: formData.image || null,
        isActive: Boolean(formData.isActive),
        metadata: finalMetadata,
      };

      if (id) await api.put(`/services/${id}`, payload);
      else await api.post('/services', payload);

      toast.success(`Service ${id ? 'updated' : 'created'}`);
      navigate('/services');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save service');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/services" className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg">
          <FiArrowLeft />
        </Link>
        <div>
          <h2 className="text-2xl font-bold text-gray-800">
            {id ? 'Edit Service' : 'Add New Service'}
          </h2>
          <p className="text-gray-500">Manage details and pricing rules</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="text-lg font-semibold mb-4">Basic Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Name *</label>
              <input
                type="text" name="name" value={formData.name}
                onChange={handleChange} required
                className="w-full px-4 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Slug *</label>
              <input
                type="text" name="slug" value={formData.slug}
                onChange={handleChange} required
                className="w-full px-4 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Category *</label>
              <select
                name="categoryId" value={formData.categoryId}
                onChange={handleChange} required
                className="w-full px-4 py-2 border rounded-lg"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Base Price (₹) *</label>
              <input
                type="number" name="basePrice" value={formData.basePrice}
                onChange={handleChange} required
                className="w-full px-4 py-2 border rounded-lg"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="text-sm font-medium mb-2 block">Image</label>
            {formData.image ? (
              <div className="relative inline-block border rounded-lg p-2">
                <SignedImage
                      src={formData.image}
                      alt={formData.image}
                      className="h-20 w-32 object-cover rounded"
                    />
                {/* <img src={formData.image} className="h-20 w-32 object-cover rounded" /> */}
                <button
                  type="button"
                  onClick={() => setFormData((p) => ({ ...p, image: '' }))}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                >
                  <FiX size={12} />
                </button>
              </div>
            ) : (
              <div
                onClick={() => imageInputRef.current?.click()}
                className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer"
              >
                {uploadingImage ? 'Uploading...' : 'Click to upload'}
              </div>
            )}
            <input
              type="file" ref={imageInputRef}
              onChange={handleImageUpload} className="hidden"
            />
          </div>
        </div>

        {/* Metadata Config */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex justify-between items-center border-b pb-4 mb-5">
            <h3 className="text-lg font-semibold">Configuration</h3>
            <div className="flex bg-gray-100 rounded-lg p-1">
              <button
                type="button" onClick={() => setEditorMode('visual')}
                className={`px-4 py-1.5 text-sm rounded ${editorMode === 'visual' ? 'bg-white shadow' : 'text-gray-500'}`}
              >
                Visual
              </button>
              <button
                type="button" onClick={() => setEditorMode('json')}
                className={`px-4 py-1.5 text-sm rounded ${editorMode === 'json' ? 'bg-white shadow' : 'text-gray-500'}`}
              >
                JSON
              </button>
            </div>
          </div>

          {editorMode === 'visual' ? (
            <div className="space-y-6">
              {/* Complex Pricing Toggles */}
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-3">
                <h4 className="font-medium text-blue-900 flex items-center gap-2">
                  <FiDollarSign /> Complex Pricing Options
                </h4>
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox" checked={hasGenderPrice}
                    onChange={(e) => setHasGenderPrice(e.target.checked)}
                    className="w-4 h-4 text-primary-500 rounded"
                  />
                  <span className="text-sm font-medium text-blue-800">
                    Enable Gender-Based Pricing
                  </span>
                </label>
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox" checked={hasPerSqftPrice}
                    onChange={(e) => setHasPerSqftPrice(e.target.checked)}
                    className="w-4 h-4 text-primary-500 rounded"
                  />
                  <span className="text-sm font-medium text-blue-800">
                    Enable Per Sq.Ft Pricing
                  </span>
                </label>
                <button
                  type="button" onClick={applyComplexPricing}
                  className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
                >
                  Apply Auto-Configuration
                </button>
              </div>

              {/* Custom Fields */}
              <div className="flex justify-between items-center border-t pt-4">
                <h4 className="font-medium">Custom Input Fields</h4>
                <button
                  type="button" onClick={addFormField}
                  className="px-4 py-2 bg-primary-500 text-white rounded-lg text-sm flex items-center gap-2"
                >
                  <FiPlus /> Add Field
                </button>
              </div>

              {formData.metadata.formFields.map((field, index) => (
                <div
                  key={index}
                  className="border border-gray-200 rounded-lg p-4 bg-gray-50 relative"
                >
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-2">
                    <div>
                      <label className="text-xs font-medium text-gray-600">Key</label>
                      <input
                        type="text" value={field.key || ''}
                        onChange={(e) => updateFormField(index, 'key', e.target.value)}
                        className="w-full px-2 py-1.5 border rounded"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-600">Label</label>
                      <input
                        type="text" value={field.label || ''}
                        onChange={(e) => updateFormField(index, 'label', e.target.value)}
                        className="w-full px-2 py-1.5 border rounded"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-gray-600">Type</label>
                      <select
                        value={field.type || 'text'}
                        onChange={(e) => updateFormField(index, 'type', e.target.value)}
                        className="w-full px-2 py-1.5 border rounded"
                      >
                        <option value="text">Text</option>
                        <option value="number">Number</option>
                        <option value="select">Select (Dropdown)</option>
                        <option value="boolean">Checkbox</option>
                      </select>
                    </div>
                    <div className="flex items-center mt-5">
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={!!field.required}
                          onChange={(e) => updateFormField(index, 'required', e.target.checked)}
                        /> Required
                      </label>
                    </div>
                  </div>

                  {/* ✅ Multiple toggle — only for select type */}
                  {field.type === 'select' && (
                    <div className="mb-3">
                      <label className="flex items-center gap-2 text-sm font-medium text-blue-800">
                        <input
                          type="checkbox"
                          checked={!!field.multiple}
                          onChange={(e) => updateFormField(index, 'multiple', e.target.checked)}
                        />
                        Allow multiple selections (prices will be added)
                      </label>
                    </div>
                  )}

                  {/* Select options manager */}
                  {field.type === 'select' && (
                    <div className="mt-3 p-3 bg-white border rounded-lg">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-bold text-gray-700">
                          Dropdown Options (Value & Price)
                        </span>
                        <button
                          type="button" onClick={() => addSelectOption(index)}
                          className="text-xs text-primary-600 font-medium"
                        >
                          + Add Option
                        </button>
                      </div>
                      {(field.options || []).map((opt, optIdx) => (
                        <div key={optIdx} className="flex gap-2 mb-2">
                          <input
                            type="text"
                            placeholder="Option Value (e.g. 3 Coats)"
                            value={typeof opt === 'string' ? opt : opt.value}
                            onChange={(e) =>
                              updateSelectOption(index, optIdx, 'value', e.target.value)
                            }
                            className="flex-1 px-2 py-1 text-sm border rounded"
                          />
                          <input
                            type="number"
                            placeholder="Price"
                            value={typeof opt === 'object' ? opt.price : 0}
                            onChange={(e) =>
                              updateSelectOption(
                                index, optIdx, 'price',
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="w-24 px-2 py-1 text-sm border rounded"
                          />
                          <button
                            type="button" onClick={() => removeSelectOption(index, optIdx)}
                            className="text-red-500 px-1"
                          >
                            <FiTrash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button" onClick={() => removeFormField(index)}
                    className="absolute top-2 right-2 text-red-500"
                  >
                    <FiTrash2 size={16} />
                  </button>
                </div>
              ))}

              {/* ✅ Advanced: Additional price fields on per_sqft_from_option */}
              {formData.metadata.priceCalculation?.type === 'per_sqft_from_option' && (
                <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <h4 className="font-medium text-amber-900 flex items-center gap-2 mb-3">
                    <FiList /> Per Sq.Ft Pricing — Additional Price Fields
                  </h4>
                  <p className="text-sm text-amber-800 mb-3">
                    Select which multi-select fields should contribute an extra per-sqft cost
                    (e.g. "Coats", "Paint Type"). Each selected option price × area will be added
                    to the base rate × area.
                  </p>
                  {formData.metadata.formFields
                    .filter((f) => f.type === 'select' && f.multiple)
                    .map((f) => {
                      const currentExtras =
                        formData.metadata.priceCalculation.additionalPriceFields || [];
                      const isChecked = currentExtras.includes(f.key);
                      return (
                        <label
                          key={f.key}
                          className="flex items-center gap-2 text-sm mb-1"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const newExtras = isChecked
                                ? currentExtras.filter((k) => k !== f.key)
                                : [...currentExtras, f.key];
                              updateMetadata({
                                ...formData.metadata,
                                priceCalculation: {
                                  ...formData.metadata.priceCalculation,
                                  additionalPriceFields: newExtras,
                                },
                              });
                            }}
                          />
                          {f.label || f.key}
                        </label>
                      );
                    })}
                  {formData.metadata.formFields.filter(
                    (f) => f.type === 'select' && f.multiple,
                  ).length === 0 && (
                    <p className="text-xs text-amber-700 italic">
                      No multi-select fields found. Add a "Select" field with
                      "Allow multiple selections" checked first.
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div>
              <p className="text-sm text-gray-500 mb-2">Advanced JSON Editor</p>
              <textarea
                value={metadataJson}
                onChange={handleJsonChange}
                className="w-full h-96 p-4 font-mono text-sm bg-gray-900 text-green-400 rounded-lg"
                spellCheck={false}
              />
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            type="submit" disabled={saving}
            className="px-6 py-2 bg-primary-500 text-white rounded-lg flex items-center gap-2"
          >
            <FiSave /> {saving ? 'Saving...' : 'Save Service'}
          </button>
          <Link to="/services" className="px-6 py-2 border rounded-lg">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
};

export default ServiceForm;