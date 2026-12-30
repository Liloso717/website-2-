/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Eye, Hand, PenTool, Trash2, Undo2, X } from 'lucide-react';
import type { MarkerThickness } from '../../room3d/redMarkerDraw';

interface RedMarkerBarProps {
  tool: 'draw' | 'move';
  thickness: MarkerThickness;
  strokeCount: number;
  glassSurface: string;
  pillIdle: string;
  pillActive: string;
  onToolChange: (tool: 'draw' | 'move') => void;
  onThicknessChange: (thickness: MarkerThickness) => void;
  onGoToFishTank: () => void;
  onUndo: () => void;
  onClear: () => void;
  onClose: () => void;
  onTriggerHaptic?: (ms?: number) => void;
}

/**
 * Compact floating red-marker controls for sketching 3D reference marks
 * directly on or around the fish tank and villa walls.
 */
export const RedMarkerBar = React.memo(function RedMarkerBar({
  tool,
  thickness,
  strokeCount,
  glassSurface,
  pillIdle,
  pillActive,
  onToolChange,
  onThicknessChange,
  onGoToFishTank,
  onUndo,
  onClear,
  onClose,
  onTriggerHaptic,
}: RedMarkerBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Biggs red marker"
      className={`pointer-events-auto w-[min(95vw,440px)] rounded-[22px] border px-2.5 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.32)] flex flex-col gap-1.5 ${glassSurface}`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            aria-pressed={tool === 'draw'}
            onClick={() => {
              onTriggerHaptic?.(6);
              onToolChange('draw');
            }}
            className={`min-h-[40px] px-3 rounded-full flex items-center gap-1.5 text-[12px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tool === 'draw' ? 'bg-red-600 text-white shadow-sm' : pillIdle
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            Draw
          </button>
          <button
            type="button"
            aria-pressed={tool === 'move'}
            onClick={() => {
              onTriggerHaptic?.(6);
              onToolChange('move');
            }}
            className={`min-h-[40px] px-3 rounded-full flex items-center gap-1.5 text-[12px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tool === 'move' ? pillActive : pillIdle
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            Move
          </button>
          <button
            type="button"
            title="Frame the fish tanks"
            onClick={() => {
              onTriggerHaptic?.(6);
              onGoToFishTank();
            }}
            className={`min-h-[40px] px-3 rounded-full flex items-center gap-1.5 text-[12px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${pillIdle}`}
          >
            <Eye className="w-3.5 h-3.5 text-cyan-500" />
            Fish tank
          </button>
        </div>

        <button
          type="button"
          aria-label="Put away red marker"
          onClick={() => {
            onTriggerHaptic?.(6);
            onClose();
          }}
          className={`min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center shrink-0 cursor-pointer ${pillIdle}`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-pressed={thickness === 'fine'}
            onClick={() => {
              onTriggerHaptic?.(5);
              onThicknessChange('fine');
            }}
            className={`min-h-[36px] px-2.5 rounded-full flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              thickness === 'fine' ? pillActive : pillIdle
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" aria-hidden />
            Fine
          </button>
          <button
            type="button"
            aria-pressed={thickness === 'bold'}
            onClick={() => {
              onTriggerHaptic?.(5);
              onThicknessChange('bold');
            }}
            className={`min-h-[36px] px-2.5 rounded-full flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              thickness === 'bold' ? pillActive : pillIdle
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" aria-hidden />
            Bold
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={strokeCount === 0}
            onClick={() => {
              onTriggerHaptic?.(5);
              onUndo();
            }}
            className={`min-h-[36px] px-2.5 rounded-full flex items-center gap-1 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
              strokeCount === 0 ? 'opacity-40 cursor-not-allowed' : `cursor-pointer ${pillIdle}`
            }`}
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            disabled={strokeCount === 0}
            onClick={() => {
              onTriggerHaptic?.(8);
              onClear();
            }}
            className={`min-h-[36px] px-2.5 rounded-full flex items-center gap-1 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
              strokeCount === 0 ? 'opacity-40 cursor-not-allowed' : `cursor-pointer ${pillIdle}`
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear{strokeCount > 0 ? ` (${strokeCount})` : ''}
          </button>
        </div>
      </div>

      <p className="px-1 text-[11px] opacity-75 leading-tight">
        {tool === 'draw'
          ? 'Drag on the fish tank or walls to draw in red · Pinch to zoom'
          : 'Drag to orbit the room · Tap Draw to keep sketching'}
      </p>
    </div>
  );
});
