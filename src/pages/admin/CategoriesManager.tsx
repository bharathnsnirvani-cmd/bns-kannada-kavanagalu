import { useState, type FormEvent } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import type { Category, Poem } from '../../types/poetry';
import {
  createCategory,
  deleteCategorySafely,
  updateCategory,
} from '../../services/poetryService';
import { useLibrary } from '../../context/LibraryContext';

interface CategoriesManagerProps {
  categories: Category[];
  poems: Poem[];
  ownerId: string;
}

export function CategoriesManager({ categories, poems, ownerId }: CategoriesManagerProps) {
  const { notify } = useLibrary();

  const [editing, setEditing] = useState<Category | null>(null);
  const [nameKannada, setNameKannada] = useState('');
  const [nameEnglish, setNameEnglish] = useState('');
  const [description, setDescription] = useState('');
  const [order, setOrder] = useState<number>(categories.length + 1);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [reassignTo, setReassignTo] = useState('');
  const [deleting, setDeleting] = useState(false);

  const startNew = () => {
    setEditing(null);
    setNameKannada('');
    setNameEnglish('');
    setDescription('');
    setOrder(categories.length + 1);
  };

  const startEdit = (cat: Category) => {
    setEditing(cat);
    setNameKannada(cat.nameKannada);
    setNameEnglish(cat.nameEnglish);
    setDescription(cat.description);
    setOrder(cat.order);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nameKannada.trim() || !nameEnglish.trim()) {
      notify('Both Kannada and English category names are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateCategory(editing.id, {
          slug: editing.slug,
          nameKannada,
          nameEnglish,
          description,
          order,
        });
        notify(`Updated category "${nameKannada}".`, 'success');
      } else {
        await createCategory(
          {
            nameKannada,
            nameEnglish,
            description,
            order,
          },
          ownerId
        );
        notify(`Created category "${nameKannada}".`, 'success');
      }
      startNew();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openDeleteModal = (cat: Category) => {
    const others = categories.filter((c) => c.id !== cat.id);
    const defaultFallback = others.find((c) => c.id === 'itare') || others[0];
    setReassignTo(defaultFallback?.id || '');
    setDeleteTarget(cat);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCategorySafely(deleteTarget.id, reassignTo || undefined);
      notify(`Deleted category "${deleteTarget.nameKannada}".`, 'success');
      if (editing?.id === deleteTarget.id) startNew();
      setDeleteTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete category.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const poemCountFor = (catId: string) => poems.filter((p) => p.categoryId === catId).length;

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-[#D9C8AE]">
        <p className="text-xs tracking-[0.16em] uppercase text-[#846232] mb-1">
          Taxonomy Management
        </p>
        <h2 className="font-editorial text-3xl font-semibold text-[#241A16]">
          Categories · ಕವನ ವಿಭಾಗಗಳು
        </h2>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Category List */}
        <div className="xl:col-span-7 bg-[#FBF8F2] border border-[#D9C8AE] divide-y divide-[#EEE4D3]">
          {categories.map((cat) => {
            const count = poemCountFor(cat.id);
            return (
              <div
                key={cat.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-xs text-[#846232] tabular-nums">
                      {String(cat.order).padStart(2, '0')}.
                    </span>
                    <h3 className="font-kannada text-lg font-semibold text-[#241A16]">
                      {cat.nameKannada}
                    </h3>
                    <span className="text-sm text-[#6B5447]">— {cat.nameEnglish}</span>
                  </div>
                  {cat.description && (
                    <p className="mt-1 font-kannada text-xs text-[#6E584B]">{cat.description}</p>
                  )}
                  <p className="mt-1.5 text-xs text-[#735A4C] tabular-nums">
                    {count} {count === 1 ? 'poem' : 'poems'} · ID: {cat.id}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(cat)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D9C8AE] bg-[#F8F3E9] text-xs font-medium text-[#38271F] hover:border-[#846232] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={categories.length <= 1}
                    onClick={() => openDeleteModal(cat)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D9C8AE] text-xs font-medium text-[#8B3228] hover:border-[#8B3228] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add / Edit Category Form */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 bg-[#FBF8F2] border border-[#D9C8AE] p-6 space-y-4 self-start"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#EEE4D3]">
            <h3 className="font-editorial text-2xl font-semibold text-[#241A16]">
              {editing ? `Edit “${editing.nameKannada}”` : 'Add New Category'}
            </h3>
            {editing && (
              <button
                type="button"
                onClick={startNew}
                className="text-xs text-[#6B5447] hover:text-[#241A16] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="cat-kn"
              className="block text-xs font-medium text-[#4B382E] mb-1.5"
            >
              Kannada Name
            </label>
            <input
              id="cat-kn"
              type="text"
              required
              maxLength={100}
              value={nameKannada}
              onChange={(e) => setNameKannada(e.target.value)}
              placeholder="ಉದಾಹರಣೆ: ಪ್ರಕೃತಿ"
              className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] font-kannada text-base text-[#241A16] focus:outline-none focus:border-[#846232]"
            />
          </div>

          <div>
            <label
              htmlFor="cat-en"
              className="block text-xs font-medium text-[#4B382E] mb-1.5"
            >
              English Name
            </label>
            <input
              id="cat-en"
              type="text"
              required
              maxLength={100}
              value={nameEnglish}
              onChange={(e) => setNameEnglish(e.target.value)}
              placeholder="Example: Nature"
              className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] focus:outline-none focus:border-[#846232]"
            />
          </div>

          <div>
            <label
              htmlFor="cat-desc"
              className="block text-xs font-medium text-[#4B382E] mb-1.5"
            >
              Short Description (Optional)
            </label>
            <textarea
              id="cat-desc"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಚಿಕ್ಕ ವಿವರಣೆ..."
              className="w-full px-3.5 py-2.5 bg-[#F8F3E9] border border-[#D9C8AE] font-kannada text-sm text-[#241A16] focus:outline-none focus:border-[#846232]"
            />
          </div>

          <div>
            <label
              htmlFor="cat-order"
              className="block text-xs font-medium text-[#4B382E] mb-1.5"
            >
              Display Order
            </label>
            <input
              id="cat-order"
              type="number"
              min={0}
              max={999}
              value={order}
              onChange={(e) => setOrder(Number(e.target.value) || 0)}
              className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] tabular-nums focus:outline-none focus:border-[#846232]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#B18A51]" />
            <span>
              {saving ? 'Saving...' : editing ? 'Save Category Changes' : 'Add Category'}
            </span>
          </button>
        </form>
      </div>

      {/* Safe Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#241A16]/60 flex items-center justify-center p-5"
        >
          <div className="max-w-md w-full bg-[#FBF8F2] border border-[#D9C8AE] p-7 space-y-5">
            <h3 className="font-editorial text-2xl font-semibold text-[#241A16]">
              Delete Category “{deleteTarget.nameKannada}”?
            </h3>
            {poemCountFor(deleteTarget.id) > 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-[#543E33] leading-relaxed">
                  This category currently holds{' '}
                  <strong className="tabular-nums">{poemCountFor(deleteTarget.id)}</strong> poem(s).
                  Choose a replacement category so no poems are orphaned:
                </p>
                <select
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                  className="w-full min-h-[44px] px-3 bg-[#F8F3E9] border border-[#D9C8AE] font-kannada text-sm text-[#241A16]"
                >
                  {categories
                    .filter((c) => c.id !== deleteTarget.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameKannada} — {c.nameEnglish}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <p className="text-sm text-[#543E33]">
                No poems are currently assigned to this category. It can be removed safely.
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] px-4 py-2 text-xs font-medium border border-[#D9C8AE] text-[#38271F] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="min-h-[42px] px-5 py-2 text-xs font-medium bg-[#7B281E] text-white hover:bg-[#5B1D16] disabled:opacity-50 cursor-pointer"
              >
                {deleting ? 'Removing...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
