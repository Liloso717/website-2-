/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Minus,
  Music2,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  StickyNote,
  X,
} from 'lucide-react';
import { TourCityRequest } from '../types';
import { playIpodSound } from '../utils/ipodSounds';
import { loadSavedBookings, type SavedBookingCard } from './tour/QuickBookingSheet';
import {
  type GlobeScheduledStop,
  type MapFilterMode,
  STICKY_PALETTES,
  type StickyNotePin,
  buildStickyNotePins,
  formatBookingDateLong,
} from './worldMapData';
import {
  type CameraPresetId,
  type WorldMap3DController,
  mountWorldMap3DScene,
} from './worldMapThreeScene';

export { type GlobeScheduledStop } from './worldMapData';

export interface WorldBookingMapProps {
  scheduledStops: GlobeScheduledStop[];
  cityRequests: TourCityRequest[];
  savedBookings?: SavedBookingCard[];
  onSelectDateKey?: (dateKey: string) => void;
  onAddBookingToCalendar?: (stop: GlobeScheduledStop) => void;
  onRequestCityStop?: (city: string, country: string) => void;
  onBookCity?: (city: string, country: string) => void;
}

const VIEW_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'gallery', label: 'Gallery 3D' },
  { id: 'front', label: 'Front' },
  { id: 'americas', label: 'Americas' },
  { id: 'europe', label: 'Europe' },
  { id: 'africa-me', label: 'Africa & ME' },
  { id: 'apac', label: 'Asia-Pac' },
];

export function WorldBookingMap({
  scheduledStops,
  cityRequests,
  savedBookings: savedBookingsProp,
  onSelectDateKey,
  onAddBookingToCalendar,
  onRequestCityStop,
  onBookCity,
}: WorldBookingMapProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<WorldMap3DController | null>(null);

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [controlsExpanded, setControlsExpanded] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('gallery');
  const [filterMode, setFilterMode] = useState<MapFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);

  // Fallback to localStorage Quick Bookings if parent didn't pass them explicitly
  const [localSavedBookings, setLocalSavedBookings] = useState<SavedBookingCard[]>(() =>
    loadSavedBookings()
  );

  useEffect(() => {
    if (savedBookingsProp) return;
    const sync = () => setLocalSavedBookings(loadSavedBookings());
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [savedBookingsProp]);

  const savedBookings = savedBookingsProp ?? localSavedBookings;

  const stickyNotes = useMemo(
    () => buildStickyNotePins(scheduledStops, savedBookings, cityRequests),
    [scheduledStops, savedBookings, cityRequests]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stickyNotes.filter((note) => {
      if (filterMode === 'confirmed' && note.tone !== 'confirmed' && note.tone !== 'pending') {
        return false;
      }
      if (filterMode === 'requests' && note.tone !== 'request' && !note.requestCount) {
        return false;
      }
      if (
        filterMode === 'open' &&
        note.tone !== 'book-me-warm' &&
        note.tone !== 'book-me-yellow'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        note.city.toLowerCase().includes(q) ||
        note.country.toLowerCase().includes(q) ||
        note.headline.toLowerCase().includes(q) ||
        note.serviceTag.toLowerCase().includes(q) ||
        note.noteDetails.toLowerCase().includes(q)
      );
    });
  }, [stickyNotes, filterMode, searchQuery]);

  const selectedNote = useMemo(
    () => stickyNotes.find((n) => n.id === selectedPinId) || null,
    [stickyNotes, selectedPinId]
  );

  const hoveredNote = useMemo(
    () => stickyNotes.find((n) => n.id === hoveredPinId) || null,
    [stickyNotes, hoveredPinId]
  );

  const bookedCount = useMemo(
    () => stickyNotes.filter((n) => n.tone === 'confirmed' || n.tone === 'pending').length,
    [stickyNotes]
  );

  // Keep latest notes & selection handler available to Three.js pointer callbacks
  const filteredNotesRef = useRef<StickyNotePin[]>(filteredNotes);
  filteredNotesRef.current = filteredNotes;

  const handleSelectNoteById = useCallback((noteId: string) => {
    playIpodSound('select');
    setSelectedPinId(noteId);
    const matched = filteredNotesRef.current.find((n) => n.id === noteId);
    if (matched) {
      controllerRef.current?.focusNote(matched);
    }
  }, []);

  // Mount Three.js 3D Gallery Wall World Map once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const controller = mountWorldMap3DScene(container, {
      notes: filteredNotesRef.current,
      selectedId: selectedPinId,
      onSelectNote: handleSelectNoteById,
      onHoverNote: (id) => setHoveredPinId(id),
    });

    if (!controller) {
      setWebglUnavailable(true);
      return;
    }

    setWebglUnavailable(false);
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleSelectNoteById]);

  // Sync filtered sticky notes whenever filter/search/bookings change
  useEffect(() => {
    controllerRef.current?.syncNotes(filteredNotes, selectedPinId);
  }, [filteredNotes, selectedPinId]);

  // Sync selection highlight cleanly
  useEffect(() => {
    controllerRef.current?.setSelectedId(selectedPinId);
  }, [selectedPinId]);

  const handlePresetClick = (presetId: CameraPresetId) => {
    playIpodSound('click');
    setActivePreset(presetId);
    controllerRef.current?.setCameraPreset(presetId);
  };

  const handleReset = () => {
    playIpodSound('click');
    setActivePreset('gallery');
    setSelectedPinId(null);
    controllerRef.current?.setCameraPreset('gallery');
  };

  const handleSelectNoteCard = (note: StickyNotePin) => {
    playIpodSound('select');
    setSelectedPinId(note.id);
    controllerRef.current?.focusNote(note);
  };

  return (
    <section
      aria-label="Interactive 3D World Map with Book Me Sticky Notes"
      className="relative rounded-2xl overflow-hidden border border-black/15 bg-[#ECECE7] text-[#1C1B18] shadow-[0_24px_56px_rgba(0,0,0,0.42)]"
    >
      {/* 3D Gallery Wall Stage (Isolated Canvas Container — zero backdrop-filter over WebGL) */}
      <div className="relative w-full h-[430px] sm:h-[520px] bg-[#E8E8E4] select-none overflow-hidden">
        <div
          ref={canvasMountRef}
          className="w-full h-full"
          aria-label="3D interactive gallery wall world map with red pushpins, strings, and pastel Book Me sticky notes"
        />

        {webglUnavailable && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#ECECE7] text-[#1C1B18]">
            <StickyNote className="w-8 h-8 text-[#C82333] mb-2" />
            <p className="text-sm font-bold">3D WebGL view is unavailable on this browser.</p>
            <p className="text-xs text-[#55544E] mt-1 max-w-xs">
              You can still browse and book any city using the pinned sticky note cards right below.
            </p>
          </div>
        )}

        {/* Minimal Solid Top-Left Gallery Plaque */}
        <div className="absolute top-3 left-3 z-10 pointer-events-none flex flex-col gap-1.5 max-w-[260px]">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF9F5] border border-black/12 shadow-[0_6px_18px_rgba(0,0,0,0.12)]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C82333] shrink-0" />
            <span className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#1C1B18]">
              3D World Map · Book Me
            </span>
          </div>

          {hoveredNote && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1C1B18] text-[#FAF9F5] text-[11px] font-semibold shadow-md self-start">
              <MapPin className="w-3 h-3 text-[#F394A7] shrink-0" />
              <span className="truncate">
                {hoveredNote.shortCity} — {hoveredNote.serviceTag}
              </span>
            </div>
          )}
        </div>

        {/* Compact Top-Right Zoom & Reset Controls */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-[#FAF9F5] border border-black/12 rounded-lg p-1 shadow-[0_6px_18px_rgba(0,0,0,0.12)]">
          <button
            type="button"
            onClick={() => {
              playIpodSound('click');
              controllerRef.current?.zoomBy(0.82);
            }}
            aria-label="Zoom in 3D map"
            className="w-8 h-8 rounded-md bg-[#F0EFEA] hover:bg-[#E4E3DC] text-[#1C1B18] flex items-center justify-center border-0 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              playIpodSound('click');
              controllerRef.current?.zoomBy(1.22);
            }}
            aria-label="Zoom out 3D map"
            className="w-8 h-8 rounded-md bg-[#F0EFEA] hover:bg-[#E4E3DC] text-[#1C1B18] flex items-center justify-center border-0 cursor-pointer transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset 3D gallery angle"
            title="Reset 3D Gallery View"
            className="w-8 h-8 rounded-md bg-[#F0EFEA] hover:bg-[#E4E3DC] text-[#1C1B18] flex items-center justify-center border-0 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Collapsible Bottom Control Dock (keeps 3D gallery stage clean & unobstructed) */}
        <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col items-start gap-1.5 pointer-events-none">
          <button
            type="button"
            onClick={() => {
              playIpodSound('click');
              setControlsExpanded((prev) => !prev);
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF9F5] hover:bg-white border border-black/14 text-[11px] font-bold text-[#1C1B18] shadow-[0_6px_16px_rgba(0,0,0,0.12)] cursor-pointer transition-colors"
          >
            <span>{controlsExpanded ? 'Hide Map Controls' : 'Map Controls & Views'}</span>
            {controlsExpanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>

          {controlsExpanded && (
            <div className="pointer-events-auto w-full rounded-xl bg-[#FAF9F5] border border-black/14 p-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.16)] flex flex-col gap-2">
              {/* Row 1: Camera Presets + Search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {VIEW_PRESETS.map((preset) => {
                    const active = activePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handlePresetClick(preset.id)}
                        className={`px-2.5 py-1.5 min-h-[32px] rounded-lg text-[11px] font-bold whitespace-nowrap border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1C1B18] border-[#1C1B18] text-[#FAF9F5]'
                            : 'bg-[#F0EFEA] border-black/10 text-[#3B3A35] hover:bg-[#E5E4DD]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-[190px]">
                  <Search className="w-3.5 h-3.5 text-[#75746E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Find city or note..."
                    aria-label="Search 3D world map sticky notes"
                    className="w-full h-8 pl-8 pr-7 rounded-lg bg-white border border-black/14 focus:border-[#C82333] text-xs text-[#1C1B18] placeholder:text-[#8A8982] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#75746E] hover:text-[#1C1B18] bg-transparent border-0 p-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Sticky Note Tone Filters + Hint */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-black/8">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'all', label: `All Notes (${stickyNotes.length})` },
                      { id: 'confirmed', label: `Booked (${bookedCount})` },
                      { id: 'open', label: 'Book Me Open' },
                      { id: 'requests', label: `Fan Votes (${cityRequests.length})` },
                    ] as const
                  ).map((tab) => {
                    const active = filterMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setFilterMode(tab.id);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#C82333] border-[#C82333] text-white'
                            : 'bg-white border-black/12 text-[#44433D] hover:bg-[#F0EFEA]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <span className="text-[11px] text-[#66655F] font-medium">
                  Drag to orbit · Scroll/pinch to zoom · Tap any sticky note or red pin
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Selected Sticky Note Book Me Inspector Card */}
      {selectedNote && (() => {
        const palette = STICKY_PALETTES[selectedNote.tone];
        return (
          <div className="p-4 sm:p-5 border-t border-black/12 bg-[#F7F6F1]">
            <div
              className="rounded-xl p-4 sm:p-5 border-2 shadow-[0_12px_28px_rgba(0,0,0,0.12)]"
              style={{
                backgroundColor: palette.paperHex,
                borderColor: palette.borderHex,
                color: palette.inkHex,
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/10 text-[10px] font-mono font-extrabold uppercase tracking-wider">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: palette.pinHex }}
                      />
                      {palette.label}
                    </span>
                    <span className="text-[11px] font-semibold opacity-75">
                      {selectedNote.serviceTag}
                    </span>
                  </div>

                  <h4 className="text-lg sm:text-xl font-black tracking-tight mt-1.5 leading-tight">
                    {selectedNote.city}
                  </h4>
                  <p className="text-xs font-bold opacity-85 mt-0.5">{selectedNote.headline}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedPinId(null)}
                  aria-label="Close sticky note details"
                  className="w-8 h-8 rounded-lg bg-black/10 hover:bg-black/18 flex items-center justify-center border-0 cursor-pointer shrink-0 transition-colors"
                  style={{ color: palette.inkHex }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed mt-3 opacity-90">
                {selectedNote.noteDetails}
              </p>

              {/* Key Book Me Info Row */}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/8">
                  <CalendarDays className="w-3.5 h-3.5" />
                  {selectedNote.dateLabel}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/8">
                  <Clock className="w-3.5 h-3.5" />
                  {selectedNote.budgetOrStatus}
                </span>
                {selectedNote.requestCount ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/8">
                    <Music2 className="w-3.5 h-3.5" />
                    {selectedNote.requestCount} Fan{' '}
                    {selectedNote.requestCount === 1 ? 'Vote' : 'Votes'}
                  </span>
                ) : null}
              </div>

              {/* Pinned Live Bookings inside this city */}
              {selectedNote.bookings && selectedNote.bookings.length > 0 && (
                <div className="mt-3 space-y-2 border-t border-black/12 pt-3">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-widest opacity-70">
                    Scheduled Dates in {selectedNote.shortCity}
                  </div>
                  {selectedNote.bookings.map((stop) => (
                    <div
                      key={stop.id}
                      className="rounded-lg bg-white/60 border border-black/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{stop.title}</div>
                        <div className="text-[11px] opacity-80">
                          {formatBookingDateLong(stop.dateKey)}
                          {stop.timeLabel ? ` · ${stop.timeLabel}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {onSelectDateKey && (
                          <button
                            type="button"
                            onClick={() => {
                              playIpodSound('click');
                              onSelectDateKey(stop.dateKey);
                            }}
                            className="px-2.5 py-1 rounded-md bg-[#1C1B18] text-white text-[11px] font-bold border-0 cursor-pointer hover:opacity-90"
                          >
                            View Date
                          </button>
                        )}
                        {onAddBookingToCalendar && (
                          <button
                            type="button"
                            onClick={() => {
                              playIpodSound('click');
                              onAddBookingToCalendar(stop);
                            }}
                            className="px-2.5 py-1 rounded-md bg-black/12 text-current text-[11px] font-bold border-0 cursor-pointer hover:bg-black/20 inline-flex items-center gap-1"
                          >
                            <CalendarPlus className="w-3 h-3" />
                            Calendar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Saved Quick Bookings inside this city */}
              {selectedNote.savedCards && selectedNote.savedCards.length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-black/12 pt-3">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-widest opacity-70">
                    Your Saved Book Me Notes
                  </div>
                  {selectedNote.savedCards.map((card) => (
                    <div
                      key={card.id}
                      className="rounded-lg bg-white/60 border border-black/10 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-extrabold">{card.service}</span>
                        <span className="opacity-75">
                          {' '}
                          · {formatBookingDateLong(card.date)} ({card.refId})
                        </span>
                      </div>
                      {card.budget && <span className="font-mono font-bold">${card.budget}</span>}
                    </div>
                  ))}
                </div>
              )}

              {/* Direct Book Me + Request Stop Action Buttons */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {onBookCity && (
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('select');
                      onBookCity(selectedNote.shortCity, selectedNote.country);
                    }}
                    className="flex-1 sm:flex-none min-h-[42px] px-4 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-black text-[#FAF9F5] text-xs font-extrabold inline-flex items-center justify-center gap-2 border-0 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#F3E99A]" />
                    <span>Book Me in {selectedNote.shortCity}</span>
                  </button>
                )}

                {onRequestCityStop && (
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      onRequestCityStop(selectedNote.shortCity, selectedNote.country);
                    }}
                    className="flex-1 sm:flex-none min-h-[42px] px-4 py-2.5 rounded-xl bg-black/12 hover:bg-black/20 text-current text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border-0 cursor-pointer transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Request Song / Stop</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Pinned Location Notes Strip (1-tap jump to any 3D sticky note on the gallery wall) */}
      <div className="px-4 py-3 sm:px-5 border-t border-black/10 bg-[#FAF9F5]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#5E5D57]">
            Wall Sticky Notes ({filteredNotes.length})
          </div>
          <span className="text-[11px] text-[#7A7972]">Tap a note to zoom camera</span>
        </div>

        {filteredNotes.length === 0 ? (
          <div className="text-xs text-[#6B6A64] py-2">
            No pinned notes match that filter. Clear search or switch to All Notes.
          </div>
        ) : (
          <div className="flex items-stretch gap-2 overflow-x-auto pb-1 no-scrollbar">
            {filteredNotes.map((note) => {
              const palette = STICKY_PALETTES[note.tone];
              const isSelected = selectedPinId === note.id;
              return (
                <button
                  key={`strip-${note.id}`}
                  type="button"
                  onClick={() => handleSelectNoteCard(note)}
                  className={`shrink-0 w-[166px] text-left rounded-lg p-2.5 border transition-transform cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-[#C82333] -translate-y-0.5'
                      : 'hover:-translate-y-0.5'
                  }`}
                  style={{
                    backgroundColor: palette.paperHex,
                    borderColor: isSelected ? '#C82333' : palette.borderHex,
                    color: palette.inkHex,
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9px] font-mono font-extrabold uppercase tracking-wider opacity-75 truncate">
                      {palette.label}
                    </span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: palette.pinHex }}
                    />
                  </div>
                  <div className="text-xs font-black truncate mt-1">{note.shortCity}</div>
                  <div className="text-[10px] font-semibold opacity-80 truncate">
                    {note.serviceTag}
                  </div>
                  <div className="text-[10px] font-bold opacity-75 truncate mt-1 pt-1 border-t border-black/12">
                    {note.dateLabel}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default WorldBookingMap;
