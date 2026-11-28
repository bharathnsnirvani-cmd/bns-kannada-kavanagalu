import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { Category, LibraryBackupPayload, Poem } from '../../types/poetry';
import {
  analyzeBackupDuplicates,
  exportLibraryAsJson,
  exportPoemsAsCsv,
  validateBackupPayload,
} from '../../utils/poetryUtils';
import { restoreLibraryBackup } from '../../services/poetryService';
import { useLibrary } from '../../context/LibraryContext';

interface BackupExportSectionProps {
  poems: Poem[];
  categories: Category[];
  ownerId: string;
}

export function BackupExportSection({ poems, categories, ownerId }: BackupExportSectionProps) {
  const { notify } = useLibrary();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingBackup, setPendingBackup] = useState<LibraryBackupPayload | null>(null);
  const [conflictStrategy, setConflictStrategy] = useState<'skip' | 'overwrite'>('skip');
  const [confirmOverwriteChecked, setConfirmOverwriteChecked] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const duplicateReport = useMemo(() => {
    if (!pendingBackup) return null;
    return analyzeBackupDuplicates(pendingBackup, poems, categories);
  }, [pendingBackup, poems, categories]);

  const handleFileSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsedJson = JSON.parse(text);
      const validated = validateBackupPayload(parsedJson);
      setPendingBackup(validated);
      setConflictStrategy('skip');
      setConfirmOverwriteChecked(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to validate backup file.', 'error');
    } finally {
      event.target.value = '';
    }
  };

  const handleRestoreConfirm = async () => {
    if (!pendingBackup) return;
    if (
      conflictStrategy === 'overwrite' &&
      duplicateReport &&
      duplicateReport.duplicatePoems.length > 0 &&
      !confirmOverwriteChecked
    ) {
      notify('Please confirm that you intend to overwrite matched existing poems.', 'error');
      return;
    }

    setRestoring(true);
    try {
      const res = await restoreLibraryBackup(pendingBackup, ownerId, conflictStrategy);
      const summaryParts = [
        `${res.poemsAdded} poem(s) added`,
        res.poemsUpdated > 0 ? `${res.poemsUpdated} updated` : '',
        res.poemsSkipped > 0 ? `${res.poemsSkipped} duplicate(s) skipped` : '',
        `${res.categoriesAdded} new categor${res.categoriesAdded === 1 ? 'y' : 'ies'}`,
      ].filter(Boolean);
      notify(`Backup restore complete: ${summaryParts.join(', ')}.`, 'success');
      setPendingBackup(null);
      setConflictStrategy('skip');
      setConfirmOverwriteChecked(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Restore failed.', 'error');
    } finally {
      setRestoring(false);
    }
  };

  const needsOverwriteConfirmation = Boolean(
    conflictStrategy === 'overwrite' &&
      duplicateReport &&
      (duplicateReport.duplicatePoems.length > 0 || duplicateReport.existingCategoriesCount > 0)
  );

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-[#D9C8AE]">
        <p className="text-xs tracking-[0.16em] uppercase text-[#846232] mb-1">
          Archival Preservation
        </p>
        <h2 className="font-editorial text-3xl font-semibold text-[#241A16]">
          Backup, Export &amp; Recovery
        </h2>
        <p className="mt-1 text-sm text-[#5C463B]">
          Keep offline copies of every Kannada poem, draft, and category in standard UTF-8 JSON and
          CSV formats. Restoration automatically detects duplicates and never silently overwrites
          existing poems.
        </p>
      </div>

      {/* Export Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#FBF8F2] border border-[#D9C8AE] p-6 flex flex-col justify-between">
          <div>
            <FileJson className="w-6 h-6 text-[#846232] mb-4" />
            <h3 className="font-editorial text-2xl font-semibold text-[#241A16] mb-2">
              Full JSON Backup
            </h3>
            <p className="text-xs text-[#5C463B] leading-relaxed mb-6">
              Downloads all {poems.length} poem(s) (published &amp; drafts) and {categories.length}{' '}
              categories in complete lossless UTF-8 JSON suitable for validated restoration.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              exportLibraryAsJson(poems, categories);
              notify('Full JSON backup downloaded.', 'success');
            }}
            className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#B18A51]" />
            <span>Download JSON Archive</span>
          </button>
        </div>

        <div className="bg-[#FBF8F2] border border-[#D9C8AE] p-6 flex flex-col justify-between">
          <div>
            <FileSpreadsheet className="w-6 h-6 text-[#846232] mb-4" />
            <h3 className="font-editorial text-2xl font-semibold text-[#241A16] mb-2">
              Spreadsheet CSV Export
            </h3>
            <p className="text-xs text-[#5C463B] leading-relaxed mb-6">
              UTF-8 BOM encoded CSV so every Kannada character opens cleanly in Microsoft Excel,
              LibreOffice, and Google Sheets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              exportPoemsAsCsv(poems, categories);
              notify('CSV spreadsheet exported.', 'success');
            }}
            className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 border border-[#38271F] bg-[#F8F3E9] text-[#38271F] text-xs font-medium hover:bg-[#EEE4D3] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Poems CSV</span>
          </button>
        </div>

        <div className="bg-[#FBF8F2] border border-[#D9C8AE] p-6 flex flex-col justify-between">
          <div>
            <Upload className="w-6 h-6 text-[#846232] mb-4" />
            <h3 className="font-editorial text-2xl font-semibold text-[#241A16] mb-2">
              Restore JSON Backup
            </h3>
            <p className="text-xs text-[#5C463B] leading-relaxed mb-6">
              Upload a validated BNS JSON backup file. Duplicate poems and categories are inspected
              before any Firestore writes occur.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 border border-[#D9C8AE] bg-[#F8F3E9] text-[#38271F] text-xs font-medium hover:border-[#846232] transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Select Backup JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Pending Restore Validation & Duplicate Detection Panel */}
      {pendingBackup && duplicateReport && (
        <div className="border border-[#B18A51] bg-[#FBF8F2] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EEE4D3]">
            <h3 className="font-editorial text-2xl font-semibold text-[#241A16]">
              Validated Backup &amp; Duplicate Check
            </h3>
            <span className="text-xs text-[#6B5447] tabular-nums">
              Exported:{' '}
              {pendingBackup.exportedAt
                ? new Date(pendingBackup.exportedAt).toLocaleString()
                : 'Unknown date'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-[#F8F3E9] border border-[#E5D7C0] p-3.5">
              <p className="text-[#6B5447]">New Poems</p>
              <p className="font-editorial text-2xl font-semibold text-[#2F6842] tabular-nums mt-0.5">
                {duplicateReport.newPoemsCount}
              </p>
            </div>
            <div className="bg-[#F8F3E9] border border-[#E5D7C0] p-3.5">
              <p className="text-[#6B5447]">Duplicate Poems</p>
              <p className="font-editorial text-2xl font-semibold text-[#8B3228] tabular-nums mt-0.5">
                {duplicateReport.duplicatePoems.length}
              </p>
            </div>
            <div className="bg-[#F8F3E9] border border-[#E5D7C0] p-3.5">
              <p className="text-[#6B5447]">New Categories</p>
              <p className="font-editorial text-2xl font-semibold text-[#241A16] tabular-nums mt-0.5">
                {duplicateReport.newCategoriesCount}
              </p>
            </div>
            <div className="bg-[#F8F3E9] border border-[#E5D7C0] p-3.5">
              <p className="text-[#6B5447]">Existing Categories</p>
              <p className="font-editorial text-2xl font-semibold text-[#6B5447] tabular-nums mt-0.5">
                {duplicateReport.existingCategoriesCount}
              </p>
            </div>
          </div>

          {duplicateReport.duplicatePoems.length > 0 ? (
            <div className="border border-[#D9C8AE] bg-[#F8F3E9] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#38271F]">
                <AlertTriangle className="w-4 h-4 text-[#846232]" />
                <span>
                  {duplicateReport.duplicatePoems.length} existing/duplicate poem(s) detected in
                  Cloud Firestore
                </span>
              </div>

              <ul className="max-h-36 overflow-y-auto divide-y divide-[#E5D7C0] text-xs">
                {duplicateReport.duplicatePoems.map((dup, idx) => (
                  <li key={`${dup.backupId}-${idx}`} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="font-kannada font-medium text-[#241A16] truncate">
                      {dup.backupTitle}
                    </span>
                    <span className="text-[#6B5447] shrink-0">
                      Matched by{' '}
                      {dup.reason === 'id'
                        ? 'Document ID'
                        : dup.reason === 'slug'
                        ? 'URL Slug'
                        : 'Identical Title & Content'}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="pt-3 border-t border-[#E5D7C0] space-y-2.5 text-xs text-[#38271F]">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="restore-strategy"
                    checked={conflictStrategy === 'skip'}
                    onChange={() => {
                      setConflictStrategy('skip');
                      setConfirmOverwriteChecked(false);
                    }}
                    className="mt-0.5 accent-[#38271F]"
                  />
                  <span>
                    <strong className="text-[#241A16]">
                      Skip duplicates (Recommended — safe default):
                    </strong>{' '}
                    Add only missing poems and categories. Existing poems remain completely
                    untouched.
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="restore-strategy"
                    checked={conflictStrategy === 'overwrite'}
                    onChange={() => setConflictStrategy('overwrite')}
                    className="mt-0.5 accent-[#8B3228]"
                  />
                  <span>
                    <strong className="text-[#8B3228]">
                      Overwrite matched existing poems &amp; categories:
                    </strong>{' '}
                    Replace existing Firestore entries with the backup version.
                  </span>
                </label>

                {needsOverwriteConfirmation && (
                  <label className="mt-2 p-3 border border-[#C2786D] bg-[#F8E7E5] text-[#5B221B] flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmOverwriteChecked}
                      onChange={(e) => setConfirmOverwriteChecked(e.target.checked)}
                      className="mt-0.5 accent-[#7B281E]"
                    />
                    <span>
                      I confirm that I want to overwrite matched existing poems in Cloud Firestore
                      with this backup file.
                    </span>
                  </label>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-[#2F6842] bg-[#EDF5EE] border border-[#7BA182] p-3.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                No duplicate poems detected. All {duplicateReport.newPoemsCount} poem(s) will be
                restored cleanly as new entries.
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={restoring || (needsOverwriteConfirmation && !confirmOverwriteChecked)}
              onClick={handleRestoreConfirm}
              className="min-h-[44px] px-6 py-2 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] disabled:opacity-50 cursor-pointer"
            >
              {restoring
                ? 'Restoring into Cloud Firestore...'
                : conflictStrategy === 'overwrite'
                ? 'Confirm Overwrite & Restore'
                : 'Restore New Entries (Skip Duplicates)'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingBackup(null);
                setConflictStrategy('skip');
                setConfirmOverwriteChecked(false);
              }}
              className="min-h-[44px] px-5 py-2 border border-[#D9C8AE] text-xs text-[#38271F] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Restoration & Free-Tier Deployment Guide */}
      <div className="bg-[#FBF8F2] border border-[#D9C8AE] p-7 space-y-5">
        <div className="flex items-center gap-2.5 text-[#241A16]">
          <ShieldCheck className="w-5 h-5 text-[#846232]" />
          <h3 className="font-editorial text-2xl font-semibold">
            Database Recovery &amp; Free-Tier Permanence Guide
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-[#4B382E] leading-relaxed">
          <div className="space-y-2">
            <h4 className="font-medium text-[#241A16]">How Your Poems Stay Permanent</h4>
            <p>
              All poems and categories are stored permanently in Cloud Firestore—not browser
              storage. Restarting the server or redeploying the frontend never erases your poetry
              library.
            </p>
            <p>
              Recommended habit: download a <strong>Full JSON Backup</strong> once a month and keep
              a copy in Google Drive or a private GitHub repository alongside your source code.
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium text-[#241A16]">Free-Tier Plan Notes (Spark)</h4>
            <p>
              Firebase Spark free tier includes generous daily Cloud Firestore read/write quotas and
              Authentication at zero cost. Heavy traffic exceeding daily free read quotas
              temporarily pauses reads until the quota resets the following day unless upgraded.
            </p>
            <p>
              To restore onto a fresh Firestore database, sign in as administrator, open{' '}
              <strong>Backup &amp; Export</strong>, and upload your latest JSON archive.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

