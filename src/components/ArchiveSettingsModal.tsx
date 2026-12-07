import React, { useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { FamilyArchive } from '../types/family';

interface ArchiveSettingsModalProps {
  isOpen: boolean;
  archive: FamilyArchive;
  onClose: () => void;
  onUpdateHeader: (familyName: string, tagline: string) => void;
  onImportArchive: (data: FamilyArchive) => void;
  onResetSample: () => void;
}

export function ArchiveSettingsModal({
  isOpen,
  archive,
  onClose,
  onUpdateHeader,
  onImportArchive,
  onResetSample,
}: ArchiveSettingsModalProps) {
  const [familyName, setFamilyName] = useState(archive.familyName);
  const [tagline, setTagline] = useState(archive.tagline);
  const [importError, setImportError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyName.trim()) return;
    onUpdateHeader(familyName.trim(), tagline.trim());
    onClose();
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${archive.familyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-backup.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImportError('');
      const text = await file.text();
      const parsed = JSON.parse(text) as FamilyArchive;
      if (!Array.isArray(parsed.members) || !Array.isArray(parsed.photos)) {
        throw new Error('This JSON file does not match the family archive format.');
      }
      onImportArchive(parsed);
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid backup file.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Family archive settings"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-[#E5E7EB] shadow-xl p-6 md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-5 border-b border-[#E5E7EB]">
          <div>
            <h2 className="text-2xl font-semibold text-[#111827]">Customize & Backup</h2>
            <p className="text-xs text-[#6B7280] mt-1">
              Personalize your family title or export a simple JSON backup.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveDetails} className="pt-6 space-y-4 pb-6 border-b border-[#E5E7EB]">
          <div>
            <label htmlFor="fam-name" className="block text-xs font-medium text-[#374151] mb-1.5">
              Family Name
            </label>
            <input
              id="fam-name"
              type="text"
              required
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
            />
          </div>

          <div>
            <label htmlFor="fam-tagline" className="block text-xs font-medium text-[#374151] mb-1.5">
              Subtitle / Locations
            </label>
            <input
              id="fam-tagline"
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="h-10 px-4 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors"
            >
              Save Title
            </button>
          </div>
        </form>

        <div className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Export JSON</span>
            </button>

            <label className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>Import JSON</span>
              <input type="file" accept="application/json" onChange={handleImport} className="sr-only" />
            </label>
          </div>

          {importError && <p className="text-xs text-[#B91C1C]">{importError}</p>}

          <div className="pt-3 border-t border-[#F3F4F6] flex items-center justify-between">
            <span className="text-xs text-[#6B7280]">Restore the original Isambe sample data</span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#991B1B] hover:underline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Sample</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetSample();
                    onClose();
                  }}
                  className="px-3 py-1.5 text-xs font-medium bg-[#B91C1C] text-white rounded-lg"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-xs text-[#6B7280]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
