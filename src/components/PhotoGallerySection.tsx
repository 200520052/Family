import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  MapPin,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { FamilyMember, FamilyPhoto, PhotoAlbum } from '../types/family';
import { resizeImageFileToDataUrl } from '../utils/imageUpload';

interface PhotoGallerySectionProps {
  photos: FamilyPhoto[];
  members: FamilyMember[];
  onAddPhoto: (photo: FamilyPhoto) => void;
  onDeletePhoto: (photoId: string) => void;
  onSelectMember: (member: FamilyMember) => void;
}

const ALBUMS: ('All' | PhotoAlbum)[] = ['All', 'Gatherings', 'Outdoors', 'Home Life', 'Portraits'];

export function PhotoGallerySection({
  photos,
  members,
  onAddPhoto,
  onDeletePhoto,
  onSelectMember,
}: PhotoGallerySectionProps) {
  const [selectedAlbum, setSelectedAlbum] = useState<'All' | PhotoAlbum>('All');
  const [lightboxPhotoId, setLightboxPhotoId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add Photo form state
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [dateTaken, setDateTaken] = useState('2026-12-01');
  const [location, setLocation] = useState('');
  const [album, setAlbum] = useState<PhotoAlbum>('Gatherings');
  const [imageUrl, setImageUrl] = useState('');
  const [taggedIds, setTaggedIds] = useState<string[]>([]);
  const [uploadError, setUploadError] = useState('');

  const filteredPhotos = useMemo(() => {
    const sorted = [...photos].sort((a, b) => b.dateTaken.localeCompare(a.dateTaken));
    if (selectedAlbum === 'All') return sorted;
    return sorted.filter((p) => p.album === selectedAlbum);
  }, [photos, selectedAlbum]);

  const lightboxIndex = useMemo(
    () => filteredPhotos.findIndex((p) => p.id === lightboxPhotoId),
    [filteredPhotos, lightboxPhotoId],
  );
  const lightboxPhoto = lightboxIndex >= 0 ? filteredPhotos[lightboxIndex] : null;

  useEffect(() => {
    setConfirmDeleteId(null);
    if (!lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxPhotoId(null);
      if (e.key === 'ArrowRight' && lightboxIndex < filteredPhotos.length - 1) {
        setLightboxPhotoId(filteredPhotos[lightboxIndex + 1].id);
      }
      if (e.key === 'ArrowLeft' && lightboxIndex > 0) {
        setLightboxPhotoId(filteredPhotos[lightboxIndex - 1].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxPhoto, lightboxIndex, filteredPhotos]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadError('');
      const resized = await resizeImageFileToDataUrl(file, 1400);
      setImageUrl(resized);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to read image file.');
    }
  };

  const handleCreatePhoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !imageUrl.trim()) return;

    const newPhoto: FamilyPhoto = {
      id: `photo-${Date.now()}`,
      title: title.trim(),
      caption: caption.trim() || 'Shared family moment.',
      dateTaken,
      location: location.trim() || 'Family Home',
      album,
      imageUrl: imageUrl.trim(),
      memberIds: taggedIds,
    };

    onAddPhoto(newPhoto);
    setTitle('');
    setCaption('');
    setLocation('');
    setImageUrl('');
    setTaggedIds([]);
    setIsAddModalOpen(false);
  };

  const toggleTaggedMember = (id: string) => {
    setTaggedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const formatPhotoDate = (isoDate: string) => {
    const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
    if (!y || !m || !d) return isoDate;
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <section id="gallery" className="py-16 md:py-20 border-t border-[#E5E7EB]">
      <div className="max-w-[1280px] mx-auto px-6 md:px-10">
        {/* Header & Album Filters */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium text-[#164E3F] tracking-wide mb-2">
              Shared Memories
            </p>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#111827] text-balance">
              Family Photo Gallery
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Filter photo albums"
              className="flex items-center gap-1 p-1 bg-[#ECEEF1] rounded-lg overflow-x-auto"
            >
              {ALBUMS.map((alb) => (
                <button
                  key={alb}
                  type="button"
                  role="tab"
                  aria-selected={selectedAlbum === alb}
                  onClick={() => setSelectedAlbum(alb)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedAlbum === alb
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {alb}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors whitespace-nowrap shrink-0"
            >
              <ImagePlus className="w-4 h-4" />
              <span>Add Photo</span>
            </button>
          </div>
        </div>

        {/* Media-First Bento Grid */}
        {filteredPhotos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredPhotos.map((photo, index) => {
              const isWide = index === 0 && filteredPhotos.length >= 3;
              const isBroken = Boolean(failedImages[photo.id]);

              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxPhotoId(photo.id)}
                  className={`group relative text-left rounded-2xl overflow-hidden bg-[#18181B] border border-[#E5E7EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#164E3F] ${
                    isWide ? 'md:col-span-2 aspect-[16/10] md:aspect-[16/9]' : 'aspect-[4/3]'
                  }`}
                >
                  {!isBroken ? (
                    <img
                      src={photo.imageUrl}
                      alt={photo.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [photo.id]: true }))
                      }
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-[#ECEEF1] text-[#4B5563] p-6 text-center">
                      <Camera className="w-8 h-8 mb-2 text-[#6B7280]" />
                      <span className="text-sm font-medium text-[#111827]">{photo.title}</span>
                    </div>
                  )}

                  {/* Measured contrast scrim */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent opacity-90 group-hover:opacity-100 transition-opacity" />

                  <div className="absolute inset-x-0 bottom-0 p-5 md:p-6 text-white">
                    <p className="text-xs text-white/80 mb-1">
                      {photo.album} <span aria-hidden="true">·</span> {photo.location}{' '}
                      <span aria-hidden="true">·</span>{' '}
                      <span className="tabular-nums">{formatPhotoDate(photo.dateTaken)}</span>
                    </p>
                    <h3 className="text-lg md:text-xl font-semibold text-white leading-snug">
                      {photo.title}
                    </h3>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center">
            <p className="text-base font-medium text-[#111827]">
              {selectedAlbum === 'All'
                ? 'Your family photo gallery is ready for your first memory.'
                : `No photos in the ${selectedAlbum} album yet.`}
            </p>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="mt-4 h-10 px-4 inline-flex items-center gap-2 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors"
            >
              <ImagePlus className="w-4 h-4" />
              <span>Upload First Photo</span>
            </button>
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox Modal */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.title}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4 md:p-8"
          onClick={() => setLightboxPhotoId(null)}
        >
          <div
            className="w-full max-w-5xl bg-[#111827] text-white rounded-2xl overflow-hidden border border-white/15 shadow-2xl grid grid-cols-1 lg:grid-cols-[1fr_340px]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Image Viewport */}
            <div className="relative bg-black flex items-center justify-center min-h-[300px] lg:min-h-[540px]">
              {!failedImages[lightboxPhoto.id] ? (
                <img
                  src={lightboxPhoto.imageUrl}
                  alt={lightboxPhoto.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[70vh] lg:max-h-[82vh] w-full object-contain"
                />
              ) : (
                <div className="p-12 text-center text-white/70">
                  <Camera className="w-10 h-10 mx-auto mb-2" />
                  <p>{lightboxPhoto.title}</p>
                </div>
              )}

              {/* Previous / Next Controls */}
              {lightboxIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxPhotoId(filteredPhotos[lightboxIndex - 1].id)}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              {lightboxIndex < filteredPhotos.length - 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxPhotoId(filteredPhotos[lightboxIndex + 1].id)}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Lightbox Details Sidebar */}
            <div className="p-6 flex flex-col justify-between bg-[#14171C]">
              <div>
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
                  <div>
                    <p className="text-xs text-white/65 tabular-nums">
                      {lightboxPhoto.album} <span aria-hidden="true">·</span>{' '}
                      {formatPhotoDate(lightboxPhoto.dateTaken)}
                    </p>
                    <h3 className="text-xl font-semibold text-white mt-1">
                      {lightboxPhoto.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLightboxPhotoId(null)}
                    aria-label="Close lightbox"
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <p className="text-sm text-white/85 leading-relaxed mt-5">
                  {lightboxPhoto.caption}
                </p>

                <p className="text-xs text-white/65 mt-4 inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{lightboxPhoto.location}</span>
                </p>

                {lightboxPhoto.memberIds.length > 0 && (
                  <div className="mt-6 pt-5 border-t border-white/10">
                    <p className="text-xs font-medium text-white/60 mb-2.5">In This Photo</p>
                    <div className="flex flex-wrap gap-2">
                      {lightboxPhoto.memberIds.map((mid) => {
                        const member = members.find((m) => m.id === mid);
                        if (!member) return null;
                        return (
                          <button
                            key={mid}
                            type="button"
                            onClick={() => {
                              setLightboxPhotoId(null);
                              onSelectMember(member);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
                          >
                            {member.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-6 mt-6 border-t border-white/10 flex items-center justify-between">
                <span className="text-xs text-white/50 tabular-nums">
                  {lightboxIndex + 1} of {filteredPhotos.length}
                </span>

                {confirmDeleteId === lightboxPhoto.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDeletePhoto(lightboxPhoto.id);
                        setLightboxPhotoId(null);
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-[#B91C1C] text-white rounded-lg hover:bg-[#991B1B]"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1.5 text-xs text-white/70 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(lightboxPhoto.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-white/65 hover:text-[#FCA5A5] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Photo</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Photo Modal */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add family photo"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E5E7EB] shadow-xl p-6 md:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-5 border-b border-[#E5E7EB]">
              <div>
                <h3 className="text-2xl font-semibold text-[#111827]">Add a Family Photo</h3>
                <p className="text-xs text-[#6B7280] mt-1">
                  Upload from your device or paste an image address.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Close modal"
                className="w-10 h-10 flex items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePhoto} className="pt-6 space-y-4">
              {/* Upload area */}
              <div className="p-4 bg-[#F8F9FA] border border-dashed border-[#D1D5DB] rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="h-9 px-3.5 inline-flex items-center gap-2 text-xs font-medium bg-white border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Choose Image File</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-xs text-[#6B7280]">or paste URL below</span>
                </div>

                <input
                  type="text"
                  value={imageUrl.startsWith('data:') ? '' : imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  aria-label="Image URL"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                />

                {imageUrl && (
                  <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#E5E7EB] bg-white">
                    <img
                      src={imageUrl}
                      alt="Selected preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {uploadError && <p className="text-xs text-[#B91C1C]">{uploadError}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="p-title" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Photo Title *
                  </label>
                  <input
                    id="p-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Thanksgiving Pie Bake"
                    className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                  />
                </div>

                <div>
                  <label htmlFor="p-album" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Album
                  </label>
                  <select
                    id="p-album"
                    value={album}
                    onChange={(e) => setAlbum(e.target.value as PhotoAlbum)}
                    className="w-full h-10 px-3 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                  >
                    <option value="Gatherings">Gatherings</option>
                    <option value="Outdoors">Outdoors</option>
                    <option value="Home Life">Home Life</option>
                    <option value="Portraits">Portraits</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="p-date" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Date Taken
                  </label>
                  <input
                    id="p-date"
                    type="date"
                    value={dateTaken}
                    onChange={(e) => setDateTaken(e.target.value)}
                    className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F] tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="p-loc" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Location
                  </label>
                  <input
                    id="p-loc"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Portland, Oregon"
                    className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="p-caption" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Story / Caption
                </label>
                <textarea
                  id="p-caption"
                  rows={2}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write a short note about this moment..."
                  className="w-full p-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                />
              </div>

              <div>
                <p className="block text-xs font-medium text-[#374151] mb-2">
                  Tag Family Members
                </p>
                <div className="flex flex-wrap gap-2">
                  {members.map((m) => {
                    const selected = taggedIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleTaggedMember(m.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          selected
                            ? 'bg-[#164E3F] text-white border-[#164E3F]'
                            : 'bg-white text-[#374151] border-[#D1D5DB] hover:bg-[#F3F4F6]'
                        }`}
                      >
                        {m.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="h-10 px-4 text-sm font-medium border border-[#D1D5DB] text-[#374151] rounded-lg hover:bg-[#F3F4F6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!imageUrl.trim() || !title.trim()}
                  className="h-10 px-5 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  Save to Gallery
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
