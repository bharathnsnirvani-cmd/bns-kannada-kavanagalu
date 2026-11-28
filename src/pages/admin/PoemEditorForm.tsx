import { useEffect, useMemo, useState } from 'react';
import { Columns2, Eye, PenLine, Save, Send, Trash2 } from 'lucide-react';
import type { Category, Poem, PoemInput } from '../../types/poetry';
import { AUTHOR_NAME } from '../../data/seedData';
import {
  analyzePoemText,
  formatLiteraryDate,
  formatTimestampDateTime,
  getTodayIsoDate,
} from '../../utils/poetryUtils';

type EditorViewMode = 'write' | 'split' | 'preview';

interface PoemEditorFormProps {
  existingPoem: Poem | null;
  categories: Category[];
  onSave: (input: PoemInput, publishNow: boolean) => Promise<void>;
  onDelete?: (poem: Poem) => Promise<void>;
  onCancel: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export function PoemEditorForm({
  existingPoem,
  categories,
  onSave,
  onDelete,
  onCancel,
  onDirtyChange,
}: PoemEditorFormProps) {
  const defaultCategoryId = categories.find((c) => c.id === 'tatvachintane')?.id || categories[0]?.id || 'tatvachintane';

  const [title, setTitle] = useState(existingPoem?.title ?? '');
  const [englishTitle, setEnglishTitle] = useState(existingPoem?.englishTitle ?? '');
  const [content, setContent] = useState(existingPoem?.content ?? '');
  const [englishTranslation, setEnglishTranslation] = useState(
    existingPoem?.englishTranslation ?? ''
  );
  const [categoryId, setCategoryId] = useState(existingPoem?.categoryId ?? defaultCategoryId);
  const [author, setAuthor] = useState(existingPoem?.author ?? AUTHOR_NAME);
  const [slug, setSlug] = useState(existingPoem?.slug ?? '');
  const [creationDate, setCreationDate] = useState(
    existingPoem?.creationDate ?? getTodayIsoDate()
  );
  const [publishedDate, setPublishedDate] = useState(
    existingPoem?.publishedDate ?? getTodayIsoDate()
  );
  const [isPublishedStatus, setIsPublishedStatus] = useState(existingPoem?.isPublished ?? false);
  const [isFeatured, setIsFeatured] = useState(existingPoem?.isFeatured ?? false);

  const [viewMode, setViewMode] = useState<EditorViewMode>('write');
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Sync form when switching between poems
  useEffect(() => {
    setTitle(existingPoem?.title ?? '');
    setEnglishTitle(existingPoem?.englishTitle ?? '');
    setContent(existingPoem?.content ?? '');
    setEnglishTranslation(existingPoem?.englishTranslation ?? '');
    setCategoryId(existingPoem?.categoryId ?? defaultCategoryId);
    setAuthor(existingPoem?.author ?? AUTHOR_NAME);
    setSlug(existingPoem?.slug ?? '');
    setCreationDate(existingPoem?.creationDate ?? getTodayIsoDate());
    setPublishedDate(existingPoem?.publishedDate ?? getTodayIsoDate());
    setIsPublishedStatus(existingPoem?.isPublished ?? false);
    setIsFeatured(existingPoem?.isFeatured ?? false);
    setViewMode('write');
    setSavingState('idle');
    setErrorMsg('');
    setConfirmDeleteOpen(false);
  }, [existingPoem, defaultCategoryId]);

  const isDirty = useMemo(() => {
    if (!existingPoem) {
      return (
        title.trim().length > 0 ||
        englishTitle.trim().length > 0 ||
        content.trim().length > 0 ||
        englishTranslation.trim().length > 0
      );
    }
    return (
      title !== existingPoem.title ||
      englishTitle !== (existingPoem.englishTitle ?? '') ||
      content !== existingPoem.content ||
      englishTranslation !== existingPoem.englishTranslation ||
      categoryId !== existingPoem.categoryId ||
      author !== existingPoem.author ||
      slug !== existingPoem.slug ||
      creationDate !== existingPoem.creationDate ||
      publishedDate !== existingPoem.publishedDate ||
      isPublishedStatus !== existingPoem.isPublished ||
      isFeatured !== existingPoem.isFeatured
    );
  }, [
    existingPoem,
    title,
    englishTitle,
    content,
    englishTranslation,
    categoryId,
    author,
    slug,
    creationDate,
    publishedDate,
    isPublishedStatus,
    isFeatured,
  ]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  // Guard against accidental browser reload/close with unsaved writing
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const stats = useMemo(() => analyzePoemText(content), [content]);
  const selectedCategory = categories.find((c) => c.id === categoryId);

  const handleSubmitAction = async (publishNow: boolean) => {
    setErrorMsg('');
    if (!title.trim()) {
      setErrorMsg('Please enter the Kannada title of your poem.');
      return;
    }
    if (!content.trim()) {
      setErrorMsg('Please write your Kannada poem content before saving.');
      return;
    }
    setSavingState('saving');
    try {
      await onSave(
        {
          id: existingPoem?.id,
          slug: slug.trim() || undefined,
          title,
          englishTitle: englishTitle.trim(),
          content, // Exact verbatim Kannada content, spelling, punctuation, and line breaks preserved!
          englishTranslation,
          categoryId,
          author: author.trim() || AUTHOR_NAME,
          creationDate: creationDate || getTodayIsoDate(),
          publishedDate: publishNow ? publishedDate || getTodayIsoDate() : '',
          isPublished: publishNow,
          isFeatured,
        },
        publishNow
      );
      setIsPublishedStatus(publishNow);
      setSavingState('saved');
      onDirtyChange?.(false);
    } catch (err) {
      setSavingState('idle');
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save poem.');
    }
  };

  const handleConfirmedDelete = async () => {
    if (!existingPoem || !onDelete) return;
    setDeleting(true);
    try {
      await onDelete(existingPoem);
      onDirtyChange?.(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete poem.');
      setDeleting(false);
    }
  };

  const renderPreviewSheet = (compact = false) => (
    <div
      className={`border border-[#D9C8AE] bg-[#FBF8F2] ${
        compact ? 'p-6 sm:p-8' : 'px-7 sm:px-14 py-12 max-w-3xl mx-auto'
      }`}
    >
      <div className="text-center mb-8">
        <p className="text-xs text-[#735A4C] mb-2.5">
          {selectedCategory
            ? `${selectedCategory.nameKannada} · ${selectedCategory.nameEnglish}`
            : ''}{' '}
          · {formatLiteraryDate(publishedDate || creationDate)} ·{' '}
          <span className="font-medium text-[#38271F]">
            {isPublishedStatus ? 'Published' : 'Draft'}
          </span>
          {isFeatured ? ' · Featured' : ''}
        </p>
        <h3
          className={`font-kannada font-semibold text-[#241A16] mb-1.5 ${
            compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          {title || 'ಶೀರ್ಷಿಕೆ ಇಲ್ಲದ ಕವನ'}
        </h3>
        {englishTitle.trim() && (
          <p className="font-editorial italic text-lg text-[#6B5447] mb-2">{englishTitle.trim()}</p>
        )}
        <p className="font-editorial italic text-base text-[#6B5447]">By {author || AUTHOR_NAME}</p>
        <div className="w-16 h-px bg-[#B18A51] mx-auto mt-5" />
      </div>

      <div
        className={`font-kannada leading-[2.08] text-[#241A16] whitespace-pre-wrap ${
          compact ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'
        }`}
      >
        {content || 'ನಿಮ್ಮ ಕವನ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ...'}
      </div>

      {englishTranslation.trim() && (
        <div className="mt-8 pt-6 border-t border-[#E5D9C4]">
          <p className="text-xs tracking-[0.14em] uppercase text-[#846232] mb-2.5">
            English Translation
          </p>
          <div className="font-editorial italic text-base sm:text-lg leading-relaxed text-[#4B382E] whitespace-pre-wrap">
            {englishTranslation}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Editor Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#D9C8AE]">
        <div>
          <p className="text-xs tracking-[0.16em] uppercase text-[#846232] mb-1">
            {existingPoem ? 'Editing Manuscript' : 'New Manuscript'}
          </p>
          <h2 className="font-editorial text-3xl font-semibold text-[#241A16]">
            {existingPoem ? existingPoem.title : 'Write a Kannada Poem'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-[#6B5447]">
            {savingState === 'saving'
              ? 'Saving to Cloud Firestore...'
              : savingState === 'saved'
              ? 'Saved to Cloud Firestore'
              : isDirty
              ? 'Unsaved changes'
              : 'All changes saved'}
          </span>

          {/* View Mode Switcher: Write | Split Live Preview | Full Preview */}
          <div
            role="group"
            aria-label="Editor preview mode"
            className="inline-flex border border-[#D9C8AE] bg-[#FBF8F2]"
          >
            <button
              type="button"
              onClick={() => setViewMode('write')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'write'
                  ? 'bg-[#38271F] text-[#F8F3E9]'
                  : 'text-[#38271F] hover:bg-[#EEE4D3]/60'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Write</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`hidden xl:inline-flex min-h-[40px] items-center gap-1.5 px-3.5 text-xs font-medium border-l border-[#D9C8AE] transition-colors cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-[#38271F] text-[#F8F3E9]'
                  : 'text-[#38271F] hover:bg-[#EEE4D3]/60'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>Split Live Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 text-xs font-medium border-l border-[#D9C8AE] transition-colors cursor-pointer ${
                viewMode === 'preview'
                  ? 'bg-[#38271F] text-[#F8F3E9]'
                  : 'text-[#38271F] hover:bg-[#EEE4D3]/60'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Full Preview</span>
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-4 border border-[#C2786D] bg-[#F8E7E5] text-sm text-[#5B221B]"
        >
          {errorMsg}
        </div>
      )}

      {viewMode === 'preview' ? (
        /* Live Distraction-Free Reading Preview */
        <div className="space-y-6">
          {renderPreviewSheet(false)}
          <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              disabled={savingState === 'saving'}
              onClick={() => handleSubmitAction(false)}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 border border-[#38271F]/40 bg-[#FBF8F2] text-[#38271F] text-xs font-medium hover:border-[#38271F] cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save as Draft</span>
            </button>
            <button
              type="button"
              disabled={savingState === 'saving'}
              onClick={() => handleSubmitAction(true)}
              className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] cursor-pointer"
            >
              <Send className="w-4 h-4 text-[#B18A51]" />
              <span>{existingPoem?.isPublished ? 'Update Published Poem' : 'Publish Poem'}</span>
            </button>
          </div>
        </div>
      ) : (
        /* Writing Desk Form (Standard or Split Live Preview) */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Primary Kannada Writing Canvas */}
          <div
            className={`${
              viewMode === 'split' ? 'xl:col-span-6' : 'xl:col-span-8'
            } space-y-5 bg-[#FBF8F2] border border-[#D9C8AE] p-6 sm:p-8`}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="poem-title"
                  className="block text-xs font-medium text-[#4B382E] mb-2"
                >
                  Poem Title (Kannada) *
                </label>
                <input
                  id="poem-title"
                  type="text"
                  maxLength={200}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setSavingState('idle');
                  }}
                  placeholder="ಉದಾಹರಣೆ: ಓ ಮನವೇ"
                  className="w-full min-h-[48px] px-4 py-2.5 bg-[#F8F3E9] border border-[#D9C8AE] font-kannada text-xl font-semibold text-[#241A16] placeholder:text-[#9A8475] focus:outline-none focus:border-[#846232]"
                />
              </div>

              <div>
                <label
                  htmlFor="poem-english-title"
                  className="block text-xs font-medium text-[#4B382E] mb-2"
                >
                  English Title (Optional)
                </label>
                <input
                  id="poem-english-title"
                  type="text"
                  maxLength={200}
                  value={englishTitle}
                  onChange={(e) => {
                    setEnglishTitle(e.target.value);
                    setSavingState('idle');
                  }}
                  placeholder="Optional English subtitle"
                  className="w-full min-h-[48px] px-4 py-2.5 bg-[#F8F3E9] border border-[#D9C8AE] font-editorial text-xl text-[#241A16] placeholder:text-[#9A8475] focus:outline-none focus:border-[#846232]"
                />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label htmlFor="poem-content" className="text-xs font-medium text-[#4B382E]">
                  Original Kannada Poem (Unicode, spelling &amp; line breaks preserved verbatim)
                </label>
                <span className="text-xs text-[#735A4C] tabular-nums">
                  {stats.words} words · {stats.characters} chars · {stats.lines} lines ·{' '}
                  {stats.stanzas} stanzas
                </span>
              </div>
              <textarea
                id="poem-content"
                rows={15}
                maxLength={25000}
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  setSavingState('idle');
                }}
                placeholder="ನಿಮ್ಮ ಕನ್ನಡ ಕವನವನ್ನು ಇಲ್ಲಿ ಬರೆಯಿರಿ...&#10;&#10;ಪ್ರತಿಯೊಂದು ಪದ, ವಿರಾಮಚಿಹ್ನೆ ಮತ್ತು ಸಾಲು ಯಥಾವತ್ತಾಗಿ ಸಂರಕ್ಷಿಸಲ್ಪಡುತ್ತದೆ."
                className="w-full px-5 py-4 bg-[#F8F3E9] border border-[#D9C8AE] font-kannada text-lg leading-[2.0] text-[#241A16] placeholder:text-[#9A8475] focus:outline-none focus:border-[#846232] resize-y"
              />
            </div>

            <div>
              <label
                htmlFor="poem-english"
                className="block text-xs font-medium text-[#4B382E] mb-2"
              >
                English Translation (Optional — leave blank if none)
              </label>
              <textarea
                id="poem-english"
                rows={5}
                maxLength={25000}
                value={englishTranslation}
                onChange={(e) => {
                  setEnglishTranslation(e.target.value);
                  setSavingState('idle');
                }}
                placeholder="Optional author-written English translation..."
                className="w-full px-4 py-3 bg-[#F8F3E9] border border-[#D9C8AE] font-editorial text-lg leading-relaxed text-[#241A16] placeholder:text-[#9A8475] focus:outline-none focus:border-[#846232] resize-y"
              />
            </div>
          </div>

          {/* Right Panel: Live Split Preview OR Manuscript Metadata */}
          {viewMode === 'split' && (
            <div className="xl:col-span-6 space-y-5">
              <div className="flex items-center justify-between text-xs text-[#735A4C]">
                <span className="uppercase tracking-[0.14em] text-[#846232] font-medium">
                  Live Reading Preview
                </span>
                <span className="tabular-nums">{stats.readMinutes} min read</span>
              </div>
              {renderPreviewSheet(true)}
            </div>
          )}

          {/* Manuscript Metadata Panel */}
          <div className={`${viewMode === 'split' ? 'xl:col-span-12' : 'xl:col-span-4'} space-y-5`}>
            <div className="bg-[#FBF8F2] border border-[#D9C8AE] p-6 space-y-4">
              <h3 className="font-editorial text-xl font-semibold text-[#241A16] pb-3 border-b border-[#EEE4D3]">
                Manuscript Details
              </h3>

              <div
                className={
                  viewMode === 'split'
                    ? 'grid grid-cols-1 md:grid-cols-3 gap-4'
                    : 'space-y-4'
                }
              >
                <div>
                  <label
                    htmlFor="poem-category"
                    className="block text-xs font-medium text-[#4B382E] mb-1.5"
                  >
                    Category
                  </label>
                  <select
                    id="poem-category"
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      setSavingState('idle');
                    }}
                    className="w-full min-h-[44px] px-3 bg-[#F8F3E9] border border-[#D9C8AE] text-sm font-kannada text-[#241A16] focus:outline-none focus:border-[#846232]"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.nameKannada} — {cat.nameEnglish}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="poem-author"
                    className="block text-xs font-medium text-[#4B382E] mb-1.5"
                  >
                    Author Attribution
                  </label>
                  <input
                    id="poem-author"
                    type="text"
                    maxLength={100}
                    value={author}
                    onChange={(e) => {
                      setAuthor(e.target.value);
                      setSavingState('idle');
                    }}
                    className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] focus:outline-none focus:border-[#846232]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="poem-pub-status"
                    className="block text-xs font-medium text-[#4B382E] mb-1.5"
                  >
                    Publication Status
                  </label>
                  <select
                    id="poem-pub-status"
                    value={isPublishedStatus ? 'published' : 'draft'}
                    onChange={(e) => {
                      setIsPublishedStatus(e.target.value === 'published');
                      setSavingState('idle');
                    }}
                    className="w-full min-h-[44px] px-3 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] focus:outline-none focus:border-[#846232]"
                  >
                    <option value="draft">Draft (Private to Author)</option>
                    <option value="published">Published (Visible to Readers)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="poem-creation-date"
                    className="block text-xs font-medium text-[#4B382E] mb-1.5"
                  >
                    Creation Date
                  </label>
                  <input
                    id="poem-creation-date"
                    type="date"
                    value={creationDate}
                    onChange={(e) => {
                      setCreationDate(e.target.value);
                      setSavingState('idle');
                    }}
                    className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] tabular-nums focus:outline-none focus:border-[#846232]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="poem-published-date"
                    className="block text-xs font-medium text-[#4B382E] mb-1.5"
                  >
                    Publication Date
                  </label>
                  <input
                    id="poem-published-date"
                    type="date"
                    value={publishedDate}
                    onChange={(e) => {
                      setPublishedDate(e.target.value);
                      setSavingState('idle');
                    }}
                    className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] tabular-nums focus:outline-none focus:border-[#846232]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="poem-slug"
                    className="block text-xs font-medium text-[#4B382E] mb-1.5"
                  >
                    URL Slug (Optional)
                  </label>
                  <input
                    id="poem-slug"
                    type="text"
                    maxLength={160}
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value);
                      setSavingState('idle');
                    }}
                    placeholder="auto-generated-if-empty"
                    className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] text-xs text-[#241A16] focus:outline-none focus:border-[#846232]"
                  />
                </div>
              </div>

              {existingPoem && (
                <div className="pt-3 border-t border-[#EEE4D3] text-xs text-[#6B5447] flex flex-wrap items-center justify-between gap-2 tabular-nums">
                  <span>Last Updated</span>
                  <span className="font-medium text-[#38271F]">
                    {formatTimestampDateTime(existingPoem.updatedAt)}
                  </span>
                </div>
              )}

              <label className="flex items-center gap-3 pt-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => {
                    setIsFeatured(e.target.checked);
                    setSavingState('idle');
                  }}
                  className="w-4 h-4 accent-[#38271F]"
                />
                <span className="text-sm text-[#38271F]">Mark as Featured Kavana</span>
              </label>
            </div>

            {/* Action Buttons */}
            <div className="bg-[#FBF8F2] border border-[#D9C8AE] p-6 space-y-3">
              <div
                className={
                  viewMode === 'split' ? 'grid grid-cols-1 sm:grid-cols-3 gap-3' : 'space-y-3'
                }
              >
                <button
                  type="button"
                  disabled={savingState === 'saving'}
                  onClick={() => handleSubmitAction(true)}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4 text-[#B18A51]" />
                  <span>{existingPoem?.isPublished ? 'Update Published Poem' : 'Publish Poem'}</span>
                </button>

                <button
                  type="button"
                  disabled={savingState === 'saving'}
                  onClick={() => handleSubmitAction(false)}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-[#38271F]/35 bg-[#F8F3E9] text-[#38271F] text-sm font-medium hover:border-[#38271F] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{existingPoem?.isPublished ? 'Unpublish & Save Draft' : 'Save Draft'}</span>
                </button>

                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full min-h-[46px] text-xs font-medium text-[#6B5447] hover:text-[#241A16] border border-transparent hover:border-[#D9C8AE] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              {existingPoem && onDelete && (
                <div className="pt-4 mt-2 border-t border-[#EEE4D3]">
                  {confirmDeleteOpen ? (
                    <div className="p-4 border border-[#C2786D] bg-[#F8E7E5] space-y-3">
                      <p className="text-xs text-[#5B221B] leading-relaxed">
                        Permanently delete “{existingPoem.title}” from Cloud Firestore? This action
                        cannot be undone.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={handleConfirmedDelete}
                          className="flex-1 min-h-[40px] px-3 py-1.5 bg-[#7B281E] text-white text-xs font-medium hover:bg-[#5B1D16] cursor-pointer"
                        >
                          {deleting ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOpen(false)}
                          className="flex-1 min-h-[40px] px-3 py-1.5 border border-[#C2786D] text-xs text-[#5B221B] cursor-pointer"
                        >
                          Keep Poem
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(true)}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 text-xs font-medium text-[#8B3228] hover:text-[#5B1D16] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Poem</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

