import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiSearch, FiPlus, FiEdit2, FiTrash2, FiGrid, FiList, FiMenu } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../api';
import Loader from '../../components/Common/Loader';
import SearchBar from '../../components/Common/SearchBar';
// Drag and Drop Imports
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import categoryAPI from '../../api/categories';
import SignedImage from '../../components/SignedImage';

// ── Sortable Row Component ──
const SortableRow = ({ category, onDelete }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: category.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative',
    zIndex: isDragging ? 1 : 0,
    backgroundColor: isDragging ? '#f9fafb' : 'white',
  };

  return (
    <tr ref={setNodeRef} style={style} className="hover:bg-gray-50 transition group">
      {/* Drag Handle */}
      <td className="px-4 py-4 whitespace-nowrap w-10">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100"
        >
          <FiMenu size={18} />
        </button>
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <div className="flex items-center">
          {category.image && (
            <SignedImage
              src={category.image}
              alt={category.name}
              className="w-8 h-8 rounded-lg object-cover mr-3"
            />
          )}
          <span className="font-medium text-gray-900">{category.name}</span>
        </div>
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
        {category.slug}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
        {category.Services?.length || 0}
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <span
          className={`px-2 py-1 text-xs font-medium rounded-full ${category.isActive
            ? 'bg-green-100 text-green-800'
            : 'bg-gray-100 text-gray-800'
            }`}
        >
          {category.isActive ? 'Active' : 'Inactive'}
        </span>
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-right">
        <Link
          to={`/categories/${category.id}/edit`}
          className="text-blue-500 hover:text-blue-700 mr-3"
        >
          <FiEdit2 className="w-4 h-4 inline" />
        </Link>
        <button
          onClick={() => onDelete(category.id)}
          className="text-red-500 hover:text-red-700"
        >
          <FiTrash2 className="w-4 h-4 inline" />
        </button>
      </td>
    </tr>
  );
};

// ── Main Component ──
const CategoriesList = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid');
  const [search, setSearch] = useState('');

  // DnD Sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const response = await api.get('/categories');
      // Assuming your API returns categories sorted by sortOrder already
      setCategories(response.data.data || []);
    } catch (error) {
      toast.error('Failed to fetch categories');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this category?')) return;
    try {
      await api.delete(`/categories/${id}`);
      toast.success('Category deleted successfully');
      fetchCategories();
    } catch (error) {
      toast.error('Failed to delete category');
    }
  };

  // ── Drag End Handler ──
  const handleDragEnd = async (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = categories.findIndex((c) => c.id === active.id);
    const newIndex = categories.findIndex((c) => c.id === over.id);

    // 1. Optimistically update the UI immediately
    const newCategories = arrayMove(categories, oldIndex, newIndex);
    setCategories(newCategories);

    // 2. Sync with Backend
    try {
      // Since we moved one item, we need to update the sortOrder of the moved item.
      // A simple approach is to send the new index as the sortOrder.
      // If you have a bulk-sort endpoint, it's better to send all IDs.
      // For a single-item update route:
      const movedItem = newCategories[newIndex];

      const payload = { sortOrder: newIndex }
      console.log("payload::", payload);
      const res = await categoryAPI.shortUpdate(movedItem.id, payload)
      console.log("rrr::", res)
      toast.success('Order updated');

      // Optional: If you have a bulk-sort API endpoint, use it instead:
      // const payload = newCategories.map((cat, idx) => ({ id: cat.id, sortOrder: idx }));
      // await api.patch('/categories/bulk-sort', { categories: payload });

    } catch (error) {
      toast.error('Failed to save new order');
      // Revert if failed
      fetchCategories();
    }
  };

  const filteredCategories = categories.filter((cat) =>
    cat.name.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <Loader />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Categories</h2>
          <p className="text-gray-500">Manage service categories and display order</p>
        </div>
        <div className="flex items-center gap-3">
          <SearchBar onSearch={setSearch} placeholder="Search categories..." />
          <Link
            to="/categories/new"
            className="px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 transition flex items-center gap-2"
          >
            <FiPlus /> Add Category
          </Link>
          <div className="flex border border-gray-200 rounded-lg overflow-hidden">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 ${viewMode === 'grid' ? 'bg-primary-500 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'}`}
            >
              <FiGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 ${viewMode === 'list' ? 'bg-primary-500 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'}`}
            >
              <FiList className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'grid' ? (
        /* GRID VIEW (Static) */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredCategories.map((category) => (
            <div key={category.id} className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  {category.image && (
                    <SignedImage
                      src={category.image}
                      alt={category.name}
                      className="w-8 h-8 rounded-lg object-cover mr-3"
                    />

                  )}
                  <div>
                    <h3 className="font-semibold text-gray-800">{category.name}</h3>
                    <p className="text-sm text-gray-500">{category.Services?.length || 0} services</p>
                  </div>
                </div>
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${category.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                  {category.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              {category.description && (
                <p className="mt-2 text-sm text-gray-600 line-clamp-2">{category.description}</p>
              )}
              <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-2">
                <Link to={`/categories/${category.id}/edit`} className="flex-1 px-3 py-2 bg-primary-50 text-primary-600 rounded-lg text-sm font-medium hover:bg-primary-100 transition text-center">
                  <FiEdit2 className="inline mr-1" /> Edit
                </Link>
                <button onClick={() => handleDelete(category.id)} className="px-3 py-2 bg-red-50 text-red-600 rounded-lg text-sm font-medium hover:bg-red-100 transition">
                  <FiTrash2 className="inline mr-1" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* LIST VIEW WITH DRAG AND DROP */
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 w-10"></th> {/* Drag Handle Col */}
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Slug</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Services</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>

                <SortableContext items={filteredCategories.map(c => c.id)} strategy={verticalListSortingStrategy}>
                  <tbody className="divide-y divide-gray-200">
                    {filteredCategories.map((category) => (
                      <SortableRow
                        key={category.id}
                        category={category}
                        onDelete={handleDelete}
                      />
                    ))}
                  </tbody>
                </SortableContext>
              </table>
            </DndContext>
          </div>
        </div>
      )}

      {filteredCategories.length === 0 && (
        <div className="text-center py-12 text-gray-400">No categories found</div>
      )}
    </div>
  );
};

export default CategoriesList;