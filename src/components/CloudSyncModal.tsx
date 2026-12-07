import React, { useState } from 'react';
import { Check, Cloud, LogIn, LogOut, MailPlus, Trash2, Users, X } from 'lucide-react';
import { User } from 'firebase/auth';
import { FamilyAccessRecord, FamilyInvite } from '../types/family';

interface CloudSyncModalProps {
  isOpen: boolean;
  user: User | null;
  activeFamilyId: string | null;
  isOwner: boolean;
  accessList: FamilyAccessRecord[];
  invites: FamilyInvite[];
  authError: string;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onInviteEmail: (email: string) => Promise<void>;
  onRevokeInvite: (inviteId: string) => Promise<void>;
  onRemoveAccess: (uid: string) => Promise<void>;
}

export function CloudSyncModal({
  isOpen,
  user,
  activeFamilyId,
  isOwner,
  accessList,
  invites,
  authError,
  onClose,
  onSignIn,
  onSignOut,
  onInviteEmail,
  onRevokeInvite,
  onRemoveAccess,
}: CloudSyncModalProps) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  if (!isOpen) return null;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setSubmitting(true);
    setFeedback('');
    try {
      await onInviteEmail(inviteEmail.trim());
      setInviteEmail('');
      setFeedback('Invitation saved. Ask them to sign in with that Google account.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not send invite.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cloud sync and family login"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E5E7EB] shadow-xl p-6 md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-5 border-b border-[#E5E7EB]">
          <div>
            <h2 className="text-2xl font-semibold text-[#111827]">Cloud Sync & Login</h2>
            <p className="text-xs text-[#6B7280] mt-1">
              Sync members, photos, and birthday notes across devices.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="pt-6 space-y-6">
          {authError && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {authError}
            </div>
          )}

          {!user ? (
            <div className="p-5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl space-y-4">
              <div className="flex items-start gap-3">
                <Cloud className="w-5 h-5 text-[#164E3F] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-[#111827]">
                    Sign in to enable shared cloud sync
                  </h3>
                  <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">
                    Sign in with Google so updates to your family tree, uploaded photos, and
                    birthday notes save automatically to the cloud and stay in sync for invited
                    relatives.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignIn}
                className="w-full h-11 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google</span>
              </button>
            </div>
          ) : (
            <>
              {/* Connected Account Card */}
              <div className="p-4 bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#164E3F] flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {activeFamilyId ? 'Cloud sync active' : 'Signed in'}
                    </span>
                  </p>
                  <p className="text-sm font-semibold text-[#111827] truncate mt-0.5">
                    {user.displayName || 'Family Member'}
                  </p>
                  <p className="text-xs text-[#6B7280] truncate">{user.email}</p>
                </div>

                <button
                  type="button"
                  onClick={onSignOut}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium border border-[#D1D5DB] bg-white text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              {/* Invite Relative Section (Owner Only) */}
              {activeFamilyId && isOwner && (
                <div className="space-y-3 pt-2 border-t border-[#E5E7EB]">
                  <div>
                    <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
                      <MailPlus className="w-4 h-4 text-[#164E3F]" />
                      <span>Invite a Family Member</span>
                    </h3>
                    <p className="text-xs text-[#6B7280] mt-1">
                      Enter their Google email so they can sign in and edit the shared archive.
                    </p>
                  </div>

                  <form onSubmit={handleInvite} className="flex items-center gap-2">
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="relative@gmail.com"
                      aria-label="Relative Google email"
                      className="flex-1 h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="h-10 px-4 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      Invite
                    </button>
                  </form>

                  {feedback && <p className="text-xs text-[#164E3F]">{feedback}</p>}

                  {invites.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <p className="text-xs font-medium text-[#4B5563]">Invitations</p>
                      <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-xl">
                        {invites.map((inv) => (
                          <div
                            key={inv.id}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[#111827] truncate">{inv.email}</p>
                              <p className="text-[#6B7280] capitalize">{inv.status}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRevokeInvite(inv.id)}
                              aria-label={`Remove invite for ${inv.email}`}
                              className="p-1.5 text-[#6B7280] hover:text-[#B91C1C] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Active Synced Accounts */}
              {activeFamilyId && accessList.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
                  <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#164E3F]" />
                    <span>Synced Household Accounts ({accessList.length})</span>
                  </h3>
                  <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-xl">
                    {accessList.map((acc) => (
                      <div
                        key={acc.uid}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#111827] truncate">{acc.displayName}</p>
                          <p className="text-[#6B7280] capitalize">{acc.role}</p>
                        </div>
                        {isOwner && acc.uid !== user.uid && (
                          <button
                            type="button"
                            onClick={() => onRemoveAccess(acc.uid)}
                            className="text-xs text-[#991B1B] hover:underline"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
