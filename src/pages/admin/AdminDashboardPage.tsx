import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Archive,
  BookOpen,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  FileEdit,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PenSquare,
  Search,
  Settings,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useLibrary } from '../../context/LibraryContext';
import { AdminLoginView } from './AdminLoginView';
import { PoemEditorForm } from './PoemEditorForm';
import { CategoriesManager } from './CategoriesManager';
import { BackupExportSection } from './BackupExportSection';
import { AccountSettingsSection } from './AccountSettingsSection';
import { createPoem, deletePoem, updatePoem } from '../../services/poetryService';
import type { Poem, PoemInput } from '../../types/poetry';
import {
  formatLiteraryDate,
  formatTimestampDateTime,
  getPoemSortTime,
  getPoemUpdatedTime,
} from '../../utils/poetryUtils';
import { usePageSeo } from '../../utils/seo';

type AdminTab =
  | 'overview'
  | 'all'
  | 'new'
  | 'drafts'
  | 'published'
  | 'featured'
  | 'categories'
  | 'backup'
  | 'settings';

const NAV_LINKS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'all', label: 'All Poems', icon: BookOpen },
  { id: 'new', label: 'Add New Poem', icon: PenSquare },
  { id: 'drafts', label: 'Drafts', icon: FileEdit },
  { id: 'published', label: 'Published Poems', icon: ExternalLink },
  { id: 'featured', label: 'Featured Poems', icon: Star },
  { id: 'categories', label: 'Categories', icon: FolderKanban },
  { id: 'backup', label: 'Backup & Export', icon: Archive },
  { id: 'settings', label: 'Account Settings', icon: Settings },
];

export function AdminDashboardPage() {
  usePageSeo({
    title: 'Author Dashboard',
    description: 'Private Author Desk for BNS Kannada Kavanagalu.',
    noIndex: true,
  });

  const { user, isAdmin, authReady, signingOut, poems, categories, logoutAdmin, notify } =
    useLibrary();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [editingPoem, setEditingPoem] = useState<Poem | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState<AdminTab | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'updated'>('newest');
  const [previewPoem, setPreviewPoem] = useState<Poem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Poem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const stats = useMemo(() => {
    const published = poems.filter((p) => p.isPublished);
    const drafts = poems.filter((p) => !p.isPublished);
    const featured = poems.filter((p) => p.isFeatured);
    return {
      total: poems.length,
      published: published.length,
      drafts: drafts.length,
      featured: featured.length,
      categories: categories.length,
    };
  }, [poems, categories]);

  const recentlyUpdatedPoems = useMemo(
    () => [...poems].sort((a, b) => getPoemUpdatedTime(b) - getPoemUpdatedTime(a)).slice(0, 5),
    [poems]
  );

  const recentPublishingActivity = useMemo(
    () =>
      poems
        .filter((p) => p.isPublished)
        .sort((a, b) => getPoemSortTime(b) - getPoemSortTime(a))
        .slice(0, 5),
    [poems]
  );

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = poems.filter((p) => {
      if (activeTab === 'drafts' && p.isPublished) return false;
      if (activeTab === 'published' && !p.isPublished) return false;
      if (activeTab === 'featured' && !p.isFeatured) return false;
      if (activeTab === 'all' || activeTab === 'featured') {
        if (statusFilter === 'published' && !p.isPublished) return false;
        if (statusFilter === 'draft' && p.isPublished) return false;
      }
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          (p.englishTitle || '').toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortOrder === 'updated') {
        return getPoemUpdatedTime(b) - getPoemUpdatedTime(a);
      }
      const diff = getPoemSortTime(b) - getPoemSortTime(a);
      return sortOrder === 'newest' ? diff : -diff;
    });
  }, [poems, activeTab, searchQuery, categoryFilter, statusFilter, sortOrder]);

  if (!authReady || !user || !isAdmin) {
    return <AdminLoginView />;
  }

  const requestTabChange = (nextTab: AdminTab) => {
    if (activeTab === 'new' && editorDirty && nextTab !== 'new') {
      setPendingTab(nextTab);
      return;
    }
    if (nextTab === 'new') {
      setEditingPoem(null);
    }
    setActiveTab(nextTab);
    setMobileNavOpen(false);
  };

  const openEditPoem = (poem: Poem) => {
    setEditingPoem(poem);
    setActiveTab('new');
    setMobileNavOpen(false);
  };

  const handleSavePoem = async (input: PoemInput, publishNow: boolean) => {
    if (editingPoem) {
      await updatePoem(editingPoem.id, editingPoem, { ...input, isPublished: publishNow });
      notify(
        publishNow
          ? `Updated and published “${input.title}”.`
          : `Saved “${input.title}” as a private draft.`,
        'success'
      );
    } else {
      await createPoem({ ...input, isPublished: publishNow }, user.uid);
      notify(
        publishNow
          ? `Published “${input.title}” to the library.`
          : `Saved “${input.title}” as a private draft.`,
        'success'
      );
    }
    setEditingPoem(null);
    setEditorDirty(false);
    setActiveTab(publishNow ? 'published' : 'drafts');
  };

  const handleQuickToggleFeatured = async (poem: Poem) => {
    try {
      await updatePoem(poem.id, poem, {
        title: poem.title,
        englishTitle: poem.englishTitle || '',
        content: poem.content,
        englishTranslation: poem.englishTranslation,
        categoryId: poem.categoryId,
        author: poem.author,
        slug: poem.slug,
        creationDate: poem.creationDate,
        publishedDate: poem.publishedDate,
        isPublished: poem.isPublished,
        isFeatured: !poem.isFeatured,
      });
      notify(
        !poem.isFeatured
          ? `Marked “${poem.title}” as Featured.`
          : `Removed “${poem.title}” from Featured.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update featured status.', 'error');
    }
  };

  const handleQuickTogglePublish = async (poem: Poem) => {
    try {
      const nextPub = !poem.isPublished;
      await updatePoem(poem.id, poem, {
        title: poem.title,
        englishTitle: poem.englishTitle || '',
        content: poem.content,
        englishTranslation: poem.englishTranslation,
        categoryId: poem.categoryId,
        author: poem.author,
        slug: poem.slug,
        creationDate: poem.creationDate,
        publishedDate: poem.publishedDate,
        isPublished: nextPub,
        isFeatured: poem.isFeatured,
      });
      notify(
        nextPub
          ? `Published “${poem.title}” publicly.`
          : `Moved “${poem.title}” back to private drafts.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update status.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePoem(deleteTarget.id);
      notify(`Deleted “${deleteTarget.title}”.`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete poem.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const isListView =
    activeTab === 'all' ||
    activeTab === 'drafts' ||
    activeTab === 'published' ||
    activeTab === 'featured';

  return (
    <div className="min-h-screen bg-[#F8F3E9] text-[#38271F] flex flex-col lg:flex-row">
      {/* Mobile Top Bar */}
      <div className="lg:hidden sticky top-0 z-40 h-14 px-4 bg-[#241A16] text-[#F8F3E9] flex items-center justify-between border-b border-[#B18A51]/25">
        <span className="font-editorial text-xl tracking-wide">BNS Author Desk</span>
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-label="Toggle dashboard menu"
          className="w-10 h-10 inline-flex items-center justify-center border border-[#D9C8AE]/30 cursor-pointer"
        >
          {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Literary Sidebar */}
      <aside
        className={`${
          mobileNavOpen ? 'block' : 'hidden'
        } lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#241A16] text-[#EEE4D3] parchment-dark border-r border-[#B18A51]/20 lg:min-h-screen lg:sticky lg:top-0`}
      >
        <div className="p-6 border-b border-[#D9C8AE]/15">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#B18A51] mb-1">
            Author Sanctuary
          </p>
          <h1 className="font-editorial text-2xl font-semibold text-[#F8F3E9]">
            BNS Kavanagalu
          </h1>
          <p className="text-xs text-[#D9C8AE]/75 mt-1 truncate">{user.email}</p>
        </div>

        <nav aria-label="Dashboard sections" className="flex-1 p-3 space-y-1">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => requestTabChange(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2 flex items-center justify-between text-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#38271F] text-[#F8F3E9] border border-[#B18A51]/45'
                    : 'text-[#D9C8AE] hover:text-[#F8F3E9] hover:bg-[#38271F]/50 border border-transparent'
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${active ? 'text-[#B18A51]' : 'opacity-75'}`} />
                  <span className="whitespace-nowrap">{item.label}</span>
                </span>
                {item.id === 'drafts' && stats.drafts > 0 && (
                  <span className="text-xs tabular-nums text-[#B18A51]">{stats.drafts}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#D9C8AE]/15 space-y-2">
          <Link
            to="/"
            className="w-full min-h-[40px] px-3.5 py-2 inline-flex items-center gap-2.5 text-xs text-[#D9C8AE] hover:text-[#F8F3E9] transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Public Library</span>
          </Link>
          <button
            type="button"
            disabled={signingOut}
            onClick={logoutAdmin}
            className="w-full min-h-[40px] px-3.5 py-2 inline-flex items-center gap-2.5 text-xs text-[#D9C8AE] hover:text-[#F8F3E9] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex-1 min-w-0 p-5 sm:p-8 lg:p-10 parchment-grain">
        <div className="max-w-6xl mx-auto">
          {/* 1. OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="pb-5 border-b border-[#D9C8AE] flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs tracking-[0.16em] uppercase text-[#846232] mb-1">
                    Author Desk
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#241A16]">
                    Welcome back, BNS
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => requestTabChange('new')}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] transition-colors cursor-pointer"
                >
                  <PenSquare className="w-4 h-4 text-[#B18A51]" />
                  <span>Write New Poem</span>
                </button>
              </div>

              {/* Animated Dashboard Statistics */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {[
                  { label: 'Total Poems', value: stats.total, target: 'all' as AdminTab },
                  { label: 'Published', value: stats.published, target: 'published' as AdminTab },
                  { label: 'Private Drafts', value: stats.drafts, target: 'drafts' as AdminTab },
                  { label: 'Featured', value: stats.featured, target: 'featured' as AdminTab },
                  { label: 'Categories', value: stats.categories, target: 'categories' as AdminTab },
                ].map((stat, idx) => (
                  <motion.button
                    key={stat.label}
                    type="button"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: idx * 0.05 }}
                    onClick={() => requestTabChange(stat.target)}
                    className="text-left bg-[#FBF8F2] border border-[#D9C8AE] p-5 hover:border-[#B18A51] transition-colors cursor-pointer"
                  >
                    <p className="text-xs text-[#6B5447] mb-2">{stat.label}</p>
                    <p className="font-editorial text-4xl font-semibold text-[#241A16] tabular-nums">
                      {stat.value}
                    </p>
                  </motion.button>
                ))}
              </div>

              {/* Recently Updated Poems + Recent Publishing Activity */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Recently Updated Poems */}
                <div className="bg-[#FBF8F2] border border-[#D9C8AE]">
                  <div className="px-6 py-4 border-b border-[#EEE4D3] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#846232]" />
                      <h3 className="font-editorial text-2xl font-semibold text-[#241A16]">
                        Recently Updated Poems
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => requestTabChange('all')}
                      className="text-xs font-medium text-[#846232] hover:text-[#241A16] cursor-pointer"
                    >
                      Manage all
                    </button>
                  </div>
                  {recentlyUpdatedPoems.length === 0 ? (
                    <p className="px-6 py-8 text-sm text-[#6B5447]">No poems saved yet.</p>
                  ) : (
                    <div className="divide-y divide-[#EEE4D3]">
                      {recentlyUpdatedPoems.map((poem) => {
                        const cat = categoryMap.get(poem.categoryId);
                        return (
                          <div
                            key={poem.id}
                            className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-kannada text-lg font-semibold text-[#241A16] truncate">
                                {poem.title}
                              </p>
                              <p className="text-xs text-[#6B5447] mt-0.5 tabular-nums">
                                {cat ? cat.nameKannada : poem.categoryId} ·{' '}
                                {poem.isPublished ? 'Published' : 'Draft'} · Updated{' '}
                                {formatTimestampDateTime(poem.updatedAt)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPreviewPoem(poem)}
                                className="min-h-[34px] px-3 py-1 border border-[#D9C8AE] text-xs text-[#5C463B] hover:border-[#846232] cursor-pointer"
                              >
                                Preview
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditPoem(poem)}
                                className="min-h-[34px] px-3 py-1 border border-[#D9C8AE] bg-[#F8F3E9] text-xs font-medium text-[#38271F] hover:border-[#846232] cursor-pointer"
                              >
                                Edit
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Recent Publishing Activity */}
                <div className="bg-[#FBF8F2] border border-[#D9C8AE]">
                  <div className="px-6 py-4 border-b border-[#EEE4D3] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#846232]" />
                      <h3 className="font-editorial text-2xl font-semibold text-[#241A16]">
                        Recent Publishing Activity
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => requestTabChange('published')}
                      className="text-xs font-medium text-[#846232] hover:text-[#241A16] cursor-pointer"
                    >
                      All published
                    </button>
                  </div>
                  {recentPublishingActivity.length === 0 ? (
                    <p className="px-6 py-8 text-sm text-[#6B5447]">
                      No published poems yet. Publish a draft to share it with readers.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EEE4D3]">
                      {recentPublishingActivity.map((poem) => {
                        const cat = categoryMap.get(poem.categoryId);
                        return (
                          <div
                            key={poem.id}
                            className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-kannada text-lg font-semibold text-[#241A16] truncate">
                                {poem.title}
                              </p>
                              <p className="text-xs text-[#6B5447] mt-0.5 tabular-nums">
                                Published{' '}
                                {formatLiteraryDate(poem.publishedDate || poem.creationDate)} ·{' '}
                                {cat ? `${cat.nameKannada} (${cat.nameEnglish})` : poem.categoryId}
                                {poem.isFeatured ? ' · Featured' : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Link
                                to={`/kavana/${poem.slug}`}
                                className="min-h-[34px] inline-flex items-center px-3 py-1 border border-[#D9C8AE] bg-[#F8F3E9] text-xs font-medium text-[#846232] hover:border-[#846232]"
                              >
                                Read Live
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2, 4, 5, 6. POEM LIST VIEWS (ALL / DRAFTS / PUBLISHED / FEATURED) */}
          {isListView && (
            <div className="space-y-6">
              <div className="pb-5 border-b border-[#D9C8AE] flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs tracking-[0.16em] uppercase text-[#846232] mb-1">
                    Manuscript Library
                  </p>
                  <h2 className="font-editorial text-3xl font-semibold text-[#241A16]">
                    {activeTab === 'drafts'
                      ? 'Private Drafts'
                      : activeTab === 'published'
                      ? 'Published Poems'
                      : activeTab === 'featured'
                      ? 'Featured Poems'
                      : 'All Poems'}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => requestTabChange('new')}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] cursor-pointer"
                >
                  <PenSquare className="w-3.5 h-3.5 text-[#B18A51]" />
                  <span>New Poem</span>
                </button>
              </div>

              {/* Search, Category Filter, Status Filter & Sort Bar */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-[#FBF8F2] border border-[#D9C8AE] p-4">
                <div className="md:col-span-5 relative">
                  <Search className="w-4 h-4 text-[#846232] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title or Kannada lines..."
                    aria-label="Search poems by title or content"
                    className="w-full min-h-[42px] pl-9 pr-3 bg-[#F8F3E9] border border-[#D9C8AE] text-xs font-kannada text-[#241A16] focus:outline-none focus:border-[#846232]"
                  />
                </div>

                <div className="md:col-span-3">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label="Filter by category"
                    className="w-full min-h-[42px] px-3 bg-[#F8F3E9] border border-[#D9C8AE] text-xs font-kannada text-[#241A16] focus:outline-none focus:border-[#846232]"
                  >
                    <option value="all">All Categories ({categories.length})</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.nameKannada} — {cat.nameEnglish}
                      </option>
                    ))}
                  </select>
                </div>

                {(activeTab === 'all' || activeTab === 'featured') && (
                  <div className="md:col-span-2">
                    <select
                      value={statusFilter}
                      onChange={(e) =>
                        setStatusFilter(e.target.value as 'all' | 'published' | 'draft')
                      }
                      aria-label="Filter by publication status"
                      className="w-full min-h-[42px] px-3 bg-[#F8F3E9] border border-[#D9C8AE] text-xs text-[#241A16] focus:outline-none focus:border-[#846232]"
                    >
                      <option value="all">All Status</option>
                      <option value="published">Published</option>
                      <option value="draft">Drafts</option>
                    </select>
                  </div>
                )}

                <div
                  className={
                    activeTab === 'all' || activeTab === 'featured'
                      ? 'md:col-span-2'
                      : 'md:col-span-4'
                  }
                >
                  <select
                    value={sortOrder}
                    onChange={(e) =>
                      setSortOrder(e.target.value as 'newest' | 'oldest' | 'updated')
                    }
                    aria-label="Sort poems"
                    className="w-full min-h-[42px] px-3 bg-[#F8F3E9] border border-[#D9C8AE] text-xs text-[#241A16] focus:outline-none focus:border-[#846232]"
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="updated">Recently Updated</option>
                  </select>
                </div>
              </div>

              {filteredList.length === 0 ? (
                <div className="border border-[#D9C8AE] bg-[#FBF8F2] p-12 text-center">
                  <p className="font-editorial text-2xl text-[#241A16] mb-2">
                    No manuscripts in this view
                  </p>
                  <p className="text-sm text-[#6B5447] mb-6">
                    Start writing a new Kannada poem or adjust your search query.
                  </p>
                  <button
                    type="button"
                    onClick={() => requestTabChange('new')}
                    className="min-h-[44px] px-6 py-2.5 bg-[#38271F] text-[#F8F3E9] text-xs font-medium cursor-pointer"
                  >
                    Write New Poem
                  </button>
                </div>
              ) : (
                <div className="bg-[#FBF8F2] border border-[#D9C8AE] divide-y divide-[#EEE4D3]">
                  {filteredList.map((poem) => {
                    const cat = categoryMap.get(poem.categoryId);
                    return (
                      <div
                        key={poem.id}
                        className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <h3 className="font-kannada text-xl font-semibold text-[#241A16]">
                            {poem.title}
                          </h3>
                          <p className="text-xs text-[#6B5447] mt-1 tabular-nums">
                            <span className="font-kannada text-[#846232]">
                              {cat ? cat.nameKannada : poem.categoryId}
                            </span>
                            {cat ? ` (${cat.nameEnglish})` : ''} ·{' '}
                            <span className="font-medium text-[#38271F]">
                              {poem.isPublished ? 'Published' : 'Draft (Private)'}
                            </span>
                            {poem.isFeatured ? ' · Featured' : ''} ·{' '}
                            {formatLiteraryDate(poem.publishedDate || poem.creationDate)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleQuickToggleFeatured(poem)}
                            title={poem.isFeatured ? 'Remove from Featured' : 'Mark as Featured'}
                            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs font-medium cursor-pointer ${
                              poem.isFeatured
                                ? 'border-[#B18A51] bg-[#38271F] text-[#F8F3E9]'
                                : 'border-[#D9C8AE] bg-[#F8F3E9] text-[#5C463B] hover:border-[#846232]'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" />
                            <span>{poem.isFeatured ? 'Featured' : 'Feature'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickTogglePublish(poem)}
                            className="min-h-[38px] px-3 py-1.5 border border-[#D9C8AE] bg-[#F8F3E9] text-xs font-medium text-[#38271F] hover:border-[#846232] cursor-pointer"
                          >
                            {poem.isPublished ? 'Unpublish' : 'Publish'}
                          </button>

                          <button
                            type="button"
                            onClick={() => setPreviewPoem(poem)}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D9C8AE] bg-[#F8F3E9] text-xs font-medium text-[#38271F] hover:border-[#846232] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditPoem(poem)}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D9C8AE] bg-[#F8F3E9] text-xs font-medium text-[#38271F] hover:border-[#846232] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>

                          <Link
                            to={`/kavana/${poem.slug}`}
                            className="min-h-[38px] inline-flex items-center px-3 py-1.5 border border-[#D9C8AE] text-xs font-medium text-[#846232] hover:border-[#846232]"
                          >
                            Open Page
                          </Link>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(poem)}
                            aria-label={`Delete ${poem.title}`}
                            className="min-h-[38px] px-2.5 py-1.5 border border-[#D9C8AE] text-[#8B3228] hover:border-[#8B3228] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. ADD NEW / EDIT POEM */}
          {activeTab === 'new' && (
            <PoemEditorForm
              existingPoem={editingPoem}
              categories={categories}
              onSave={handleSavePoem}
              onDelete={async (poem) => {
                await deletePoem(poem.id);
                notify(`Deleted “${poem.title}”.`, 'info');
                setEditingPoem(null);
                setActiveTab('all');
              }}
              onCancel={() => {
                setEditingPoem(null);
                setEditorDirty(false);
                setActiveTab('all');
              }}
              onDirtyChange={setEditorDirty}
            />
          )}

          {/* 7. CATEGORIES */}
          {activeTab === 'categories' && (
            <CategoriesManager categories={categories} poems={poems} ownerId={user.uid} />
          )}

          {/* 8. BACKUP & EXPORT */}
          {activeTab === 'backup' && (
            <BackupExportSection poems={poems} categories={categories} ownerId={user.uid} />
          )}

          {/* 9. ACCOUNT SETTINGS */}
          {activeTab === 'settings' && <AccountSettingsSection />}
        </div>
      </main>

      {/* Unsaved Writing Guard Modal */}
      {pendingTab && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#241A16]/60 flex items-center justify-center p-5"
        >
          <div className="max-w-md w-full bg-[#FBF8F2] border border-[#D9C8AE] p-7 space-y-5">
            <h3 className="font-editorial text-2xl font-semibold text-[#241A16]">
              Unsaved Poem Changes
            </h3>
            <p className="text-sm text-[#543E33] leading-relaxed">
              You have unsaved writing in the Kannada poem editor. Leave without saving?
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingTab(null)}
                className="min-h-[42px] px-4 py-2 text-xs font-medium bg-[#38271F] text-[#F8F3E9] cursor-pointer"
              >
                Keep Writing
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingTab;
                  setPendingTab(null);
                  setEditorDirty(false);
                  setEditingPoem(null);
                  setActiveTab(target);
                }}
                className="min-h-[42px] px-4 py-2 text-xs font-medium border border-[#C2786D] text-[#7B281E] cursor-pointer"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Poem Delete Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#241A16]/60 flex items-center justify-center p-5"
        >
          <div className="max-w-md w-full bg-[#FBF8F2] border border-[#D9C8AE] p-7 space-y-5">
            <h3 className="font-editorial text-2xl font-semibold text-[#241A16]">
              Delete “{deleteTarget.title}”?
            </h3>
            <p className="text-sm text-[#543E33] leading-relaxed">
              This permanently removes the poem from Cloud Firestore. Consider downloading a JSON
              backup first if you wish to archive it.
            </p>
            <div className="flex items-center justify-end gap-3">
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
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Quick Poem Preview Modal (Before Publishing) */}
      {previewPoem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#241A16]/70 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
        >
          <div className="max-w-2xl w-full bg-[#FBF8F2] border border-[#D9C8AE] p-6 sm:p-10 max-h-[88vh] overflow-y-auto space-y-6 my-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#EEE4D3]">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-[#846232] mb-1">
                  {previewPoem.isPublished ? 'Published Preview' : 'Private Draft Preview'}
                </p>
                <h3 className="font-kannada text-2xl sm:text-3xl font-semibold text-[#241A16]">
                  {previewPoem.title}
                </h3>
                {previewPoem.englishTitle && (
                  <p className="font-editorial italic text-base text-[#6B5447]">
                    {previewPoem.englishTitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewPoem(null)}
                aria-label="Close preview"
                className="w-9 h-9 inline-flex items-center justify-center border border-[#D9C8AE] text-[#38271F] hover:border-[#846232] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="font-kannada text-lg leading-[2.05] text-[#241A16] whitespace-pre-wrap">
              {previewPoem.content}
            </div>

            {previewPoem.englishTranslation.trim() && (
              <div className="pt-5 border-t border-[#EEE4D3]">
                <p className="text-xs uppercase tracking-[0.14em] text-[#846232] mb-2">
                  English Translation
                </p>
                <p className="font-editorial italic text-lg text-[#4B382E] whitespace-pre-wrap">
                  {previewPoem.englishTranslation}
                </p>
              </div>
            )}

            <div className="pt-5 border-t border-[#EEE4D3] flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = previewPoem;
                  setPreviewPoem(null);
                  openEditPoem(target);
                }}
                className="min-h-[42px] px-4 py-2 border border-[#D9C8AE] bg-[#F8F3E9] text-xs font-medium text-[#38271F] hover:border-[#846232] cursor-pointer"
              >
                Edit Poem
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = previewPoem;
                  setPreviewPoem(null);
                  await handleQuickTogglePublish(target);
                }}
                className="min-h-[42px] px-5 py-2 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] cursor-pointer"
              >
                {previewPoem.isPublished ? 'Unpublish to Draft' : 'Publish Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
