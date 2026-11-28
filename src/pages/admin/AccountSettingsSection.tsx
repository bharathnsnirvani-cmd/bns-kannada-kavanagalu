import { useEffect, useState, type FormEvent } from 'react';
import { Check, LogOut, Mail, Shield, Trash2 } from 'lucide-react';
import type { ContactMessage } from '../../types/poetry';
import {
  deleteContactMessage,
  markContactMessageRead,
  subscribeContactMessages,
  updateAdminProfile,
} from '../../services/poetryService';
import { useLibrary } from '../../context/LibraryContext';
import {
  ADMIN_UID,
  BOOTSTRAPPED_ADMIN_EMAIL,
  firebaseRuntimeConfig,
  usingCustomEnvFirebase,
} from '../../lib/firebase';
import { timestampToMillis } from '../../utils/poetryUtils';
import { DatabaseDiagnosticsPanel } from './DatabaseDiagnosticsPanel';

export function AccountSettingsSection() {
  const { user, adminProfile, signingOut, refreshAdminProfile, logoutAdmin, notify } = useLibrary();

  const [displayName, setDisplayName] = useState(adminProfile?.displayName || 'Bharath N S');
  const [penName, setPenName] = useState(adminProfile?.penName || 'BNS');
  const [bio, setBio] = useState(adminProfile?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);

  useEffect(() => {
    if (adminProfile) {
      setDisplayName(adminProfile.displayName);
      setPenName(adminProfile.penName);
      setBio(adminProfile.bio);
    }
  }, [adminProfile]);

  useEffect(() => {
    const unsub = subscribeContactMessages(
      (items) => {
        const sorted = [...items].sort(
          (a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt)
        );
        setMessages(sorted);
        setLoadingMessages(false);
      },
      () => {
        setLoadingMessages(false);
      }
    );
    return () => unsub();
  }, []);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      await updateAdminProfile(user.uid, { displayName, penName, bio });
      if (adminProfile) {
        refreshAdminProfile({ ...adminProfile, displayName, penName, bio });
      }
      notify('Author profile updated in Cloud Firestore.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-[#D9C8AE] flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.16em] uppercase text-[#846232] mb-1">
            Author Identity &amp; Correspondence
          </p>
          <h2 className="font-editorial text-3xl font-semibold text-[#241A16]">
            Account Settings &amp; Reader Inbox
          </h2>
        </div>

        <button
          type="button"
          disabled={signingOut}
          onClick={logoutAdmin}
          className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 border border-[#D9C8AE] bg-[#FBF8F2] text-xs font-medium text-[#38271F] hover:border-[#8B3228] hover:text-[#8B3228] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Author Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="xl:col-span-6 bg-[#FBF8F2] border border-[#D9C8AE] p-6 space-y-4"
        >
          <h3 className="font-editorial text-2xl font-semibold text-[#241A16] pb-3 border-b border-[#EEE4D3]">
            Author Profile
          </h3>

          <div className="text-xs text-[#6B5447] space-y-1.5 bg-[#F8F3E9] border border-[#EEE4D3] p-3.5">
            <p className="break-all">
              <strong className="text-[#38271F]">Firebase Project:</strong>{' '}
              <span className="font-mono">{firebaseRuntimeConfig.projectId}</span> (
              <span className="font-mono">{firebaseRuntimeConfig.firestoreDatabaseId}</span>)
            </p>
            <p className="break-all">
              <strong className="text-[#38271F]">Authenticated Email:</strong>{' '}
              <span className="font-mono">{user?.email || 'None'}</span> (
              {user?.emailVerified ? 'Verified' : 'Unverified'})
            </p>
            <p className="break-all">
              <strong className="text-[#38271F]">Authenticated UID:</strong>{' '}
              <span className="font-mono">{user?.uid || 'None'}</span>
            </p>
            <p className="break-all">
              <strong className="text-[#38271F]">Configured Admin UID:</strong>{' '}
              <span className="font-mono">{ADMIN_UID}</span> · Role: Verified Administrator
            </p>
          </div>

          <div>
            <label htmlFor="admin-display" className="block text-xs font-medium text-[#4B382E] mb-1.5">
              Full Name
            </label>
            <input
              id="admin-display"
              type="text"
              required
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16]"
            />
          </div>

          <div>
            <label htmlFor="admin-pen" className="block text-xs font-medium text-[#4B382E] mb-1.5">
              Pen Name
            </label>
            <input
              id="admin-pen"
              type="text"
              required
              maxLength={80}
              value={penName}
              onChange={(e) => setPenName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16]"
            />
          </div>

          <div>
            <label htmlFor="admin-bio" className="block text-xs font-medium text-[#4B382E] mb-1.5">
              Private Author Bio Notes
            </label>
            <textarea
              id="admin-bio"
              rows={5}
              maxLength={2000}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] leading-relaxed"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="min-h-[44px] px-6 py-2 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] disabled:opacity-50 cursor-pointer"
          >
            {savingProfile ? 'Saving Profile...' : 'Save Profile'}
          </button>
        </form>

        {/* Reader Correspondence Inbox */}
        <div className="xl:col-span-6 bg-[#FBF8F2] border border-[#D9C8AE] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#EEE4D3]">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#846232]" />
              <h3 className="font-editorial text-2xl font-semibold text-[#241A16]">
                Reader Messages ({messages.length})
              </h3>
            </div>
          </div>

          {loadingMessages ? (
            <p className="text-sm text-[#6B5447] py-6 text-center">Loading messages...</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-[#6B5447] py-8 text-center">
              No reader messages yet. Notes sent via the Contact page appear privately here.
            </p>
          ) : (
            <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-4 border ${
                    msg.isRead
                      ? 'border-[#EEE4D3] bg-[#F8F3E9]/60'
                      : 'border-[#B18A51] bg-[#F8F3E9]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <p className="text-sm font-medium text-[#241A16]">{msg.subject}</p>
                      <p className="text-xs text-[#6B5447]">
                        {msg.senderName} · {msg.senderEmail}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await markContactMessageRead(msg.id, !msg.isRead);
                          notify(msg.isRead ? 'Marked as unread.' : 'Marked as read.', 'info');
                        }}
                        title={msg.isRead ? 'Mark unread' : 'Mark read'}
                        className="w-8 h-8 inline-flex items-center justify-center border border-[#D9C8AE] text-[#38271F] hover:border-[#846232] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteContactMessage(msg.id);
                          notify('Message deleted.', 'info');
                        }}
                        title="Delete message"
                        className="w-8 h-8 inline-flex items-center justify-center border border-[#D9C8AE] text-[#8B3228] hover:border-[#8B3228] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="font-kannada text-sm text-[#38271F] whitespace-pre-wrap leading-relaxed">
                    {msg.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Database & Security Tests */}
      <DatabaseDiagnosticsPanel />

      {/* Security & Admin Role Instructions */}
      <div className="bg-[#FBF8F2] border border-[#D9C8AE] p-6 space-y-3 text-sm text-[#4B382E] leading-relaxed">
        <div className="flex items-center gap-2 text-[#241A16]">
          <Shield className="w-4 h-4 text-[#846232]" />
          <h3 className="font-editorial text-xl font-semibold">
            Security Architecture &amp; Administrator Controls
          </h3>
        </div>
        <p>
          1. Public visitors can only query and read documents in <code>poems</code> where{' '}
          <code>{usingCustomEnvFirebase ? 'published == true' : 'isPublished == true'}</code>.
          Private drafts are blocked at the Firestore Security Rules layer.
        </p>
        <p>
          2. Only the verified administrator account matching{' '}
          <code>{BOOTSTRAPPED_ADMIN_EMAIL}</code> and Admin UID <code>{ADMIN_UID}</code> on project{' '}
          <code>{firebaseRuntimeConfig.projectId}</code> can write poems, manage categories, or view
          reader messages.
        </p>
        <p>
          3. Public admin self-registration is strictly forbidden both in the UI and in{' '}
          <code>firestore.rules</code>.
        </p>
      </div>
    </div>
  );
}
