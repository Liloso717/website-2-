import React, { useEffect, useMemo, useState } from 'react';
import { get3DItemThumbnail } from '../three/thumbnailRenderer3D';
import {
  getCachedFlatLayPiece,
  getFlatLayPieceDataUrl,
  isFlatLayPiece,
} from '../utils/flatLayExtractor';

interface ItemArtworkProps {
  itemId: string;
  className?: string;
}

/**
 * Renders every virtual wardrobe asset — photorealistic extracted flat-lay
 * garments for the 9 signature clothing/jewelry pieces, and real 3D PBR
 * Three.js studio renders for legacy accessories.
 */
export const ItemArtwork: React.FC<ItemArtworkProps> = ({
  itemId,
  className = 'w-full h-full',
}) => {
  const isFlatLay = isFlatLayPiece(itemId);
  const [flatLaySrc, setFlatLaySrc] = useState<string | null>(() =>
    isFlatLay ? getCachedFlatLayPiece(itemId) : null
  );
  const [flatLayFailed, setFlatLayFailed] = useState(false);

  useEffect(() => {
    if (!isFlatLay) return;
    const cached = getCachedFlatLayPiece(itemId);
    if (cached) {
      setFlatLaySrc(cached);
      setFlatLayFailed(false);
      return;
    }
    let active = true;
    setFlatLaySrc(null);
    setFlatLayFailed(false);
    getFlatLayPieceDataUrl(itemId)
      .then((url) => {
        if (!active) return;
        if (url) {
          setFlatLaySrc(url);
        } else {
          setFlatLayFailed(true);
        }
      })
      .catch(() => {
        if (active) setFlatLayFailed(true);
      });
    return () => {
      active = false;
    };
  }, [itemId, isFlatLay]);

  const thumb3D = useMemo(
    () => (isFlatLay ? null : get3DItemThumbnail(itemId)),
    [itemId, isFlatLay]
  );

  if (isFlatLay) {
    if (!flatLaySrc) {
      if (flatLayFailed) {
        return (
          <svg
            viewBox="0 0 64 64"
            className={`${className} text-[#5C3A21]`}
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M22 12L10 20L15 32L21 28V52H43V28L49 32L54 20L42 12L32 18L22 12Z"
              fill="currentColor"
              fillOpacity="0.18"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>
        );
      }
      return (
        <div
          className={`${className} flex items-center justify-center`}
          aria-hidden="true"
        >
          <div className="w-6 h-6 rounded-full border-2 border-slate-300 border-t-[#0284C7] animate-spin" />
        </div>
      );
    }
    return (
      <img
        src={flatLaySrc}
        alt=""
        draggable={false}
        className={`${className} object-contain select-none drop-shadow-[0_4px_8px_rgba(15,23,42,0.16)]`}
      />
    );
  }

  if (thumb3D) {
    return (
      <img
        src={thumb3D}
        alt=""
        draggable={false}
        className={`${className} object-contain select-none`}
      />
    );
  }

  switch (itemId) {
    case 'iced-crown':
      return (
        <svg viewBox="0 0 180 120" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="goldCrown" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFF2B2" />
              <stop offset="40%" stopColor="#E6A935" />
              <stop offset="75%" stopColor="#B87314" />
              <stop offset="100%" stopColor="#FFE17D" />
            </linearGradient>
            <linearGradient id="velvetCrown" x1="90" y1="26" x2="90" y2="95" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#991B1B" />
              <stop offset="100%" stopColor="#450A0A" />
            </linearGradient>
          </defs>
          <path d="M28 84C35 42 145 42 152 84H28Z" fill="url(#velvetCrown)" stroke="#181412" strokeWidth="4" />
          <path
            d="M18 96L12 34L54 62L90 18L126 62L168 34L162 96C120 108 60 108 18 96Z"
            fill="url(#goldCrown)"
            stroke="#181412"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path d="M22 84C60 94 120 94 158 84" stroke="#181412" strokeWidth="3.5" />
          {/* Diamond jewels */}
          <circle cx="12" cy="30" r="7" fill="#E0F2FE" stroke="#181412" strokeWidth="3" />
          <circle cx="90" cy="14" r="9" fill="#FFFFFF" stroke="#181412" strokeWidth="3.5" />
          <circle cx="168" cy="30" r="7" fill="#E0F2FE" stroke="#181412" strokeWidth="3" />
          <polygon points="90,54 102,70 90,86 78,70" fill="#E0F2FE" stroke="#181412" strokeWidth="3" />
          <circle cx="48" cy="76" r="6" fill="#FFFFFF" stroke="#181412" strokeWidth="2.5" />
          <circle cx="132" cy="76" r="6" fill="#FFFFFF" stroke="#181412" strokeWidth="2.5" />
          {/* Glint */}
          <path d="M90 2L93 11L102 14L93 17L90 26L87 17L78 14L87 11L90 2Z" fill="#FFFFFF" opacity="0.95" />
        </svg>
      );

    case 'chrome-trucker':
      return (
        <svg viewBox="0 0 180 115" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="truckerCrown" x1="20" y1="15" x2="155" y2="90" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id="truckerBrim" x1="15" y1="70" x2="170" y2="100" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E3A8A" />
              <stop offset="50%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#172554" />
            </linearGradient>
          </defs>
          {/* Mesh rear */}
          <path d="M22 76C22 36 52 14 90 14C128 14 156 36 156 76H22Z" fill="#1E293B" stroke="#181412" strokeWidth="4.5" />
          {/* Glossy white foam front panel */}
          <path d="M46 74C46 34 64 15 90 15C116 15 134 34 134 74H46Z" fill="url(#truckerCrown)" stroke="#181412" strokeWidth="4" />
          {/* Curved visor */}
          <path d="M12 80C44 64 136 64 168 82C146 102 36 102 12 80Z" fill="url(#truckerBrim)" stroke="#181412" strokeWidth="4.5" strokeLinejoin="round" />
          {/* Chrome Y2K Star crest */}
          <polygon
            points="90,26 96,43 114,43 100,53 105,69 90,59 75,69 80,53 66,43 84,43"
            fill="#2563EB"
            stroke="#181412"
            strokeWidth="3"
          />
          <circle cx="90" cy="49" r="5" fill="#FFFFFF" />
        </svg>
      );

    case 'velvet-durag':
      return (
        <svg viewBox="0 0 180 140" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="duragSilk" x1="20" y1="15" x2="155" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#BE123C" />
              <stop offset="45%" stopColor="#881337" />
              <stop offset="80%" stopColor="#4C0519" />
              <stop offset="100%" stopColor="#9F1239" />
            </linearGradient>
          </defs>
          {/* Flowing back cape */}
          <path d="M36 62C16 86 14 114 26 130C44 126 56 106 60 80L36 62Z" fill="url(#duragSilk)" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <path d="M144 62C164 84 164 110 154 126C136 122 124 104 122 80L144 62Z" fill="url(#duragSilk)" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          {/* Main dome */}
          <path d="M24 72C26 30 52 12 90 12C128 12 154 30 156 72C120 62 60 62 24 72Z" fill="url(#duragSilk)" stroke="#181412" strokeWidth="4.5" />
          {/* Center seam + silky highlight */}
          <path d="M90 13V64" stroke="#181412" strokeWidth="3.5" />
          <path d="M44 42C60 28 74 24 82 24" stroke="#FDA4AF" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
          {/* Forehead strap */}
          <path d="M22 68C60 58 120 58 158 68L154 84C118 75 62 75 26 84L22 68Z" fill="#6D102D" stroke="#181412" strokeWidth="4" />
        </svg>
      );

    case 'fuzzy-bucket':
      return (
        <svg viewBox="0 0 180 120" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="furGrad" x1="25" y1="15" x2="155" y2="105" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5ECE1" />
              <stop offset="50%" stopColor="#DFC7AB" />
              <stop offset="100%" stopColor="#B89774" />
            </linearGradient>
          </defs>
          <path
            d="M34 62C36 28 50 18 90 18C130 18 144 28 146 62L166 94C130 108 50 108 14 94L34 62Z"
            fill="url(#furGrad)"
            stroke="#181412"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path d="M34 62C66 72 114 72 146 62" stroke="#181412" strokeWidth="3.5" />
          {/* Fuzzy texture strokes */}
          <path d="M44 36L52 44M68 28L74 38M104 28L110 38M132 38L124 46M36 82L46 88M138 82L128 88" stroke="#9C7A56" strokeWidth="3" strokeLinecap="round" />
          {/* Embroidered Y2K emblem */}
          <circle cx="90" cy="48" r="10" fill="#5C3A21" stroke="#181412" strokeWidth="2.5" />
          <path d="M85 48H95M90 43V53" stroke="#FFE17D" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );

    case 'bling-fitted':
      return (
        <svg viewBox="0 0 180 115" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="navyCap" x1="20" y1="12" x2="160" y2="95" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E3A8A" />
              <stop offset="60%" stopColor="#172554" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>
          <path d="M24 76C26 32 52 14 90 14C128 14 154 32 156 76H24Z" fill="url(#navyCap)" stroke="#181412" strokeWidth="4.5" />
          <path d="M12 82C48 66 132 66 168 82C146 98 34 98 12 82Z" fill="#0F172A" stroke="#181412" strokeWidth="4.5" />
          {/* Gold metallic foil brim sticker */}
          <circle cx="122" cy="83" r="10" fill="#FACC15" stroke="#181412" strokeWidth="2.5" />
          {/* "00" Rhinestone embroidery */}
          <text
            x="90"
            y="58"
            textAnchor="middle"
            fill="#FFFFFF"
            stroke="#181412"
            strokeWidth="2"
            fontFamily="Bricolage Grotesque, sans-serif"
            fontWeight="800"
            fontSize="30"
          >
            00
          </text>
        </svg>
      );

    case 'amber-rimless':
      return (
        <svg viewBox="0 0 180 76" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="amberLens" x1="0" y1="10" x2="0" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D97706" stopOpacity="0.92" />
              <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.45" />
            </linearGradient>
          </defs>
          <rect x="12" y="14" width="68" height="46" rx="10" fill="url(#amberLens)" stroke="#B45309" strokeWidth="2.5" />
          <rect x="100" y="14" width="68" height="46" rx="10" fill="url(#amberLens)" stroke="#B45309" strokeWidth="2.5" />
          {/* Gold bridge & hinges */}
          <path d="M80 28C86 22 94 22 100 28" stroke="#FACC15" strokeWidth="5" strokeLinecap="round" />
          <path d="M80 28C86 22 94 22 100 28" stroke="#181412" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="4" y="24" width="12" height="7" rx="2" fill="#FACC15" stroke="#181412" strokeWidth="2" />
          <rect x="164" y="24" width="12" height="7" rx="2" fill="#FACC15" stroke="#181412" strokeWidth="2" />
          {/* Gloss reflection */}
          <path d="M24 22L44 22L28 48H18L24 22Z" fill="#FFFFFF" opacity="0.45" />
          <path d="M112 22L132 22L116 48H106L112 22Z" fill="#FFFFFF" opacity="0.45" />
        </svg>
      );

    case 'ice-rimless':
      return (
        <svg viewBox="0 0 180 76" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="iceLens" x1="0" y1="10" x2="0" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0.88" />
              <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.45" />
            </linearGradient>
          </defs>
          <path d="M12 22C12 16 17 13 24 13H72C77 13 80 17 80 23V48C80 56 72 61 62 61H28C18 61 12 54 12 45V22Z" fill="url(#iceLens)" stroke="#0369A1" strokeWidth="2.5" />
          <path d="M100 23C100 17 103 13 108 13H156C163 13 168 16 168 22V45C168 54 162 61 152 61H118C108 61 100 56 100 48V23Z" fill="url(#iceLens)" stroke="#0369A1" strokeWidth="2.5" />
          <path d="M80 27C86 21 94 21 100 27" stroke="#E2E8F0" strokeWidth="5" strokeLinecap="round" />
          <circle cx="18" cy="24" r="3" fill="#FFFFFF" />
          <circle cx="162" cy="24" r="3" fill="#FFFFFF" />
          <path d="M26 20L46 20L30 48H20L26 20Z" fill="#FFFFFF" opacity="0.55" />
          <path d="M114 20L134 20L118 48H108L114 20Z" fill="#FFFFFF" opacity="0.55" />
        </svg>
      );

    case 'shutter-shades':
      return (
        <svg viewBox="0 0 180 78" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="chromeShut" x1="0" y1="0" x2="180" y2="78" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="35%" stopColor="#CBD5E1" />
              <stop offset="65%" stopColor="#64748B" />
              <stop offset="100%" stopColor="#F8FAFC" />
            </linearGradient>
          </defs>
          <path
            d="M8 16H172V44C172 58 158 66 136 66C116 66 104 58 98 44H82C76 58 64 66 44 66C22 66 8 58 8 44V16Z"
            fill="url(#chromeShut)"
            stroke="#181412"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Slats */}
          {[26, 36, 46, 56].map((y) => (
            <React.Fragment key={y}>
              <line x1="18" y1={y} x2="76" y2={y} stroke="#181412" strokeWidth="4" strokeLinecap="round" />
              <line x1="104" y1={y} x2="162" y2={y} stroke="#181412" strokeWidth="4" strokeLinecap="round" />
            </React.Fragment>
          ))}
        </svg>
      );

    case 'rose-shield':
      return (
        <svg viewBox="0 0 180 78" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="roseGrad" x1="10" y1="10" x2="170" y2="68" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.88" />
              <stop offset="50%" stopColor="#FB7185" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FDE047" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          <path
            d="M10 22C10 14 20 10 90 10C160 10 170 14 170 22L164 52C160 64 136 68 114 62C102 58 96 46 90 46C84 46 78 58 66 62C44 68 20 64 16 52L10 22Z"
            fill="url(#roseGrad)"
            stroke="#181412"
            strokeWidth="3.5"
          />
          <path d="M24 20H156" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.65" />
          {/* Little star rivet */}
          <polygon points="154,28 156,33 161,33 157,36 158,41 154,38 150,41 151,36 147,33 152,33" fill="#FFFFFF" />
        </svg>
      );

    case 'vvs-grillz':
      return (
        <svg viewBox="0 0 120 70" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="vvsGrad" x1="10" y1="20" x2="110" y2="55" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="50%" stopColor="#BAE6FD" />
              <stop offset="100%" stopColor="#FFFFFF" />
            </linearGradient>
          </defs>
          <path d="M20 34C40 42 80 42 100 34C96 54 78 60 60 60C42 60 24 54 20 34Z" fill="url(#vvsGrad)" stroke="#181412" strokeWidth="3.5" />
          <line x1="36" y1="37" x2="36" y2="55" stroke="#181412" strokeWidth="2.5" />
          <line x1="52" y1="39" x2="52" y2="59" stroke="#181412" strokeWidth="2.5" />
          <line x1="68" y1="39" x2="68" y2="59" stroke="#181412" strokeWidth="2.5" />
          <line x1="84" y1="37" x2="84" y2="55" stroke="#181412" strokeWidth="2.5" />
          {/* Big blinding sparkle */}
          <g className="animate-glint" style={{ transformOrigin: '88px 26px' }}>
            <path d="M88 4L93 21L110 26L93 31L88 48L83 31L66 26L83 21L88 4Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2" />
          </g>
        </svg>
      );

    case 'cheek-patch':
      return (
        <svg viewBox="0 0 120 60" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="10" y="14" width="100" height="32" rx="14" fill="#F8FAFC" stroke="#181412" strokeWidth="4" />
          <rect x="38" y="18" width="44" height="24" rx="4" fill="#E2E8F0" />
          <circle cx="24" cy="24" r="2" fill="#94A3B8" />
          <circle cx="24" cy="36" r="2" fill="#94A3B8" />
          <circle cx="96" cy="24" r="2" fill="#94A3B8" />
          <circle cx="96" cy="36" r="2" fill="#94A3B8" />
        </svg>
      );

    case 'dollar-spinner':
      return (
        <svg viewBox="0 0 160 180" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="goldSpin" x1="20" y1="40" x2="140" y2="160" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#EAB308" />
              <stop offset="80%" stopColor="#A16207" />
              <stop offset="100%" stopColor="#FDE047" />
            </linearGradient>
          </defs>
          {/* Cuban Chain Arc */}
          <path d="M24 8C34 52 54 70 80 70C106 70 126 52 136 8" stroke="#EAB308" strokeWidth="14" strokeLinecap="round" strokeDasharray="8 6" />
          <path d="M24 8C34 52 54 70 80 70C106 70 126 52 136 8" stroke="#181412" strokeWidth="4" strokeLinecap="round" strokeDasharray="8 6" />
          {/* Bail */}
          <rect x="68" y="54" width="24" height="24" rx="6" fill="url(#goldSpin)" stroke="#181412" strokeWidth="4" />
          {/* Outer iced rim */}
          <circle cx="80" cy="122" r="46" fill="url(#goldSpin)" stroke="#181412" strokeWidth="4.5" />
          <circle cx="80" cy="122" r="36" fill="#181412" />
          <circle cx="80" cy="122" r="32" fill="#E0F2FE" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="5 4" />
          {/* Giant $ */}
          <text
            x="80"
            y="141"
            textAnchor="middle"
            fill="url(#goldSpin)"
            stroke="#181412"
            strokeWidth="3.5"
            fontFamily="Bricolage Grotesque, sans-serif"
            fontWeight="800"
            fontSize="58"
          >
            $
          </text>
          <path d="M126 86L130 96L140 100L130 104L126 114L122 104L112 100L122 96L126 86Z" fill="#FFFFFF" stroke="#181412" strokeWidth="2" />
        </svg>
      );

    case 'iced-cross':
      return (
        <svg viewBox="0 0 150 180" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="platCross" x1="25" y1="55" x2="125" y2="165" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#BAE6FD" />
              <stop offset="75%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#F8FAFC" />
            </linearGradient>
          </defs>
          <path d="M22 6C34 48 54 62 75 62C96 62 116 48 128 6" stroke="#E2E8F0" strokeWidth="10" strokeLinecap="round" strokeDasharray="4 6" />
          <path d="M22 6C34 48 54 62 75 62C96 62 116 48 128 6" stroke="#181412" strokeWidth="3" strokeLinecap="round" strokeDasharray="4 6" />
          {/* Cross */}
          <path
            d="M61 56H89V88H118V116H89V168H61V116H32V88H61V56Z"
            fill="url(#platCross)"
            stroke="#181412"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Baguette diamond centers */}
          <rect x="69" y="66" width="12" height="92" rx="3" fill="#FFFFFF" opacity="0.85" />
          <rect x="42" y="96" width="66" height="12" rx="3" fill="#FFFFFF" opacity="0.85" />
          <path d="M112 64L115 74L125 77L115 80L112 90L109 80L99 77L109 74L112 64Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.5" />
        </svg>
      );

    case 'webstepper-crest':
      return (
        <svg viewBox="0 0 170 170" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="crestGold" x1="25" y1="40" x2="145" y2="155" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#FDE047" />
            </linearGradient>
          </defs>
          <path d="M22 8C34 48 58 64 85 64C112 64 136 48 148 8" stroke="#D97706" strokeWidth="12" strokeLinecap="round" strokeDasharray="9 5" />
          <path d="M22 8C34 48 58 64 85 64C112 64 136 48 148 8" stroke="#181412" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="9 5" />
          {/* Shield crest */}
          <path
            d="M36 68H134L128 124C124 144 104 156 85 162C66 156 46 144 42 124L36 68Z"
            fill="url(#crestGold)"
            stroke="#181412"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path d="M48 78H122L117 120C114 135 98 145 85 150C72 145 56 135 53 120L48 78Z" fill="#3E2414" stroke="#181412" strokeWidth="3" />
          <text
            x="85"
            y="128"
            textAnchor="middle"
            fill="#FFFFFF"
            stroke="#181412"
            strokeWidth="2.5"
            fontFamily="Bricolage Grotesque, sans-serif"
            fontWeight="800"
            fontSize="44"
          >
            W
          </text>
        </svg>
      );

    case 'cuban-stack':
      return (
        <svg viewBox="0 0 180 110" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 14C34 62 146 62 164 14" stroke="#181412" strokeWidth="22" strokeLinecap="round" />
          <path d="M16 14C34 62 146 62 164 14" stroke="#EAB308" strokeWidth="15" strokeLinecap="round" strokeDasharray="10 5" />
          <path d="M22 36C44 96 136 96 158 36" stroke="#181412" strokeWidth="24" strokeLinecap="round" />
          <path d="M22 36C44 96 136 96 158 36" stroke="#E2E8F0" strokeWidth="16" strokeLinecap="round" strokeDasharray="10 6" />
          <path d="M90 74L93 82L101 85L93 88L90 96L87 88L79 85L87 82L90 74Z" fill="#FFFFFF" stroke="#181412" strokeWidth="1.5" />
        </svg>
      );

    case 'bussdown-watch':
      return (
        <svg viewBox="0 0 120 120" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="42" y="10" width="36" height="100" rx="8" fill="#CBD5E1" stroke="#181412" strokeWidth="4" />
          <polygon points="60,22 92,40 92,80 60,98 28,80 28,40" fill="#F8FAFC" stroke="#181412" strokeWidth="4.5" />
          <circle cx="60" cy="60" r="22" fill="#0F172A" stroke="#BAE6FD" strokeWidth="4" />
          <path d="M60 46V60L71 67" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M88 22L92 32L102 36L92 40L88 50L84 40L74 36L84 32L88 22Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2" />
        </svg>
      );

    case 'knuckle-rings':
      return (
        <svg viewBox="0 0 120 80" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="18" y="30" width="34" height="24" rx="7" fill="#E2E8F0" stroke="#181412" strokeWidth="4" />
          <rect x="24" y="34" width="22" height="16" rx="4" fill="#E0F2FE" />
          <rect x="64" y="34" width="32" height="22" rx="7" fill="#FDE047" stroke="#181412" strokeWidth="4" />
          <rect x="70" y="38" width="20" height="14" rx="4" fill="#FFFFFF" />
          <path d="M35 8L39 20L51 24L39 28L35 40L31 28L19 24L31 20L35 8Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2" />
        </svg>
      );

    case 'fur-stole':
      return (
        <svg viewBox="0 0 220 120" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="furStole" x1="20" y1="20" x2="200" y2="100" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="35%" stopColor="#94A3B8" />
              <stop offset="65%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
          </defs>
          <path
            d="M16 42C24 14 70 12 110 14C150 12 196 14 204 42C210 66 192 98 164 102C140 105 130 78 110 78C90 78 80 105 56 102C28 98 10 66 16 42Z"
            fill="url(#furStole)"
            stroke="#181412"
            strokeWidth="4.5"
          />
          <path d="M44 26C50 48 48 68 40 88M82 22C86 42 84 60 76 78M138 22C134 42 136 60 144 78M176 26C170 48 172 68 180 88" stroke="#334155" strokeWidth="4" strokeLinecap="round" opacity="0.55" />
        </svg>
      );

    case 'studded-belt':
      return (
        <svg viewBox="0 0 220 74" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="8" y="20" width="204" height="34" rx="8" fill="#1E1B18" stroke="#181412" strokeWidth="4" />
          {/* Rhinestone studs */}
          {[24, 42, 60, 160, 178, 196].map((x) => (
            <React.Fragment key={x}>
              <circle cx={x} cy="30" r="4" fill="#E0F2FE" />
              <circle cx={x} cy="44" r="4" fill="#FDE047" />
            </React.Fragment>
          ))}
          {/* Giant diamond buckle */}
          <rect x="78" y="10" width="64" height="54" rx="12" fill="#F8FAFC" stroke="#181412" strokeWidth="4.5" />
          <rect x="88" y="20" width="44" height="34" rx="6" fill="#EAB308" stroke="#181412" strokeWidth="3" />
          <polygon points="110,24 118,37 110,50 102,37" fill="#FFFFFF" stroke="#181412" strokeWidth="2.5" />
        </svg>
      );

    case 'throwback-patch':
      return (
        <svg viewBox="0 0 140 110" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="12" y="14" width="116" height="82" rx="14" fill="#1D4ED8" stroke="#181412" strokeWidth="4.5" />
          <rect x="20" y="22" width="100" height="66" rx="8" fill="none" stroke="#FACC15" strokeWidth="3" strokeDasharray="6 4" />
          <text
            x="70"
            y="72"
            textAnchor="middle"
            fill="#FFFFFF"
            stroke="#181412"
            strokeWidth="3"
            fontFamily="Bricolage Grotesque, sans-serif"
            fontWeight="800"
            fontSize="48"
          >
            00
          </text>
        </svg>
      );

    case 'monogram-bag':
      return (
        <svg viewBox="0 0 140 160" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M36 58C36 16 104 16 104 58" stroke="#3E2414" strokeWidth="8" strokeLinecap="round" />
          <rect x="20" y="54" width="100" height="92" rx="14" fill="#6F4528" stroke="#181412" strokeWidth="4.5" />
          <path d="M20 76L70 98L120 76" fill="#54321B" stroke="#181412" strokeWidth="4" />
          {/* Monogram pattern dots */}
          <circle cx="42" cy="116" r="4" fill="#C49A6C" />
          <circle cx="98" cy="116" r="4" fill="#C49A6C" />
          <circle cx="70" cy="128" r="4" fill="#C49A6C" />
          {/* Gold clasp */}
          <rect x="60" y="88" width="20" height="20" rx="5" fill="#FACC15" stroke="#181412" strokeWidth="3.5" />
        </svg>
      );

    case 'chrome-wings':
      return (
        <svg viewBox="0 0 320 180" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="wingChrome" x1="0" y1="0" x2="320" y2="180" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="35%" stopColor="#CBD5E1" />
              <stop offset="65%" stopColor="#64748B" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
          </defs>
          {/* Left tribal wing */}
          <path
            d="M148 92C116 48 64 16 12 24C44 48 56 64 22 76C58 84 68 96 34 114C74 114 96 122 68 148C108 142 132 122 150 106Z"
            fill="url(#wingChrome)"
            stroke="#181412"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Right tribal wing */}
          <path
            d="M172 92C204 48 256 16 308 24C276 48 264 64 298 76C262 84 252 96 286 114C246 114 224 122 252 148C212 142 188 122 170 106Z"
            fill="url(#wingChrome)"
            stroke="#181412"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'vip-sash':
      return (
        <svg viewBox="0 0 180 180" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M26 14L66 14L154 166L114 166L26 14Z" fill="#181412" stroke="#FACC15" strokeWidth="5" strokeLinejoin="round" />
          <text
            x="92"
            y="94"
            textAnchor="middle"
            transform="rotate(59 92 94)"
            fill="#FACC15"
            fontFamily="Bricolage Grotesque, sans-serif"
            fontWeight="800"
            fontSize="20"
            letterSpacing="2"
          >
            Y2K ICON
          </text>
        </svg>
      );

    case 'cash-sack':
      return (
        <svg viewBox="0 0 150 170" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="sackCanvas" x1="25" y1="40" x2="125" y2="155" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E6DCCB" />
              <stop offset="60%" stopColor="#C8B79E" />
              <stop offset="100%" stopColor="#9C8768" />
            </linearGradient>
          </defs>
          {/* Top ruffle */}
          <path d="M52 18L66 44H86L102 18L84 24L75 12L66 24L52 18Z" fill="url(#sackCanvas)" stroke="#181412" strokeWidth="4.5" strokeLinejoin="round" />
          {/* Bag body */}
          <path
            d="M54 46C24 68 14 114 26 140C38 162 112 162 124 140C136 114 126 68 96 46H54Z"
            fill="url(#sackCanvas)"
            stroke="#181412"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Tie rope */}
          <rect x="48" y="40" width="54" height="12" rx="6" fill="#92400E" stroke="#181412" strokeWidth="3.5" />
          {/* Green $ sign */}
          <text
            x="75"
            y="126"
            textAnchor="middle"
            fill="#15803D"
            stroke="#181412"
            strokeWidth="3"
            fontFamily="Bricolage Grotesque, sans-serif"
            fontWeight="800"
            fontSize="58"
          >
            $
          </text>
        </svg>
      );

    case 'cash-band':
      return (
        <svg viewBox="0 0 160 110" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="14" y="34" width="132" height="58" rx="8" fill="#166534" stroke="#181412" strokeWidth="4" />
          <rect x="14" y="20" width="132" height="58" rx="8" fill="#22C55E" stroke="#181412" strokeWidth="4" />
          <rect x="24" y="28" width="112" height="42" rx="4" fill="#86EFAC" stroke="#166534" strokeWidth="2.5" />
          {/* Paper bank wrapper */}
          <rect x="64" y="18" width="32" height="76" rx="3" fill="#FEF08A" stroke="#181412" strokeWidth="3.5" />
          <text
            x="80"
            y="58"
            textAnchor="middle"
            fill="#181412"
            fontFamily="Space Mono, monospace"
            fontWeight="700"
            fontSize="16"
          >
            10K
          </text>
        </svg>
      );

    case 'chrome-flip':
      return (
        <svg viewBox="0 0 110 180" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="razrMetal" x1="15" y1="10" x2="95" y2="170" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
          </defs>
          {/* Antenna */}
          <rect x="78" y="4" width="8" height="20" rx="4" fill="#475569" stroke="#181412" strokeWidth="3" />
          {/* Upper screen lid */}
          <rect x="20" y="18" width="70" height="72" rx="12" fill="url(#razrMetal)" stroke="#181412" strokeWidth="4" />
          <rect x="30" y="28" width="50" height="48" rx="6" fill="#0EA5E9" stroke="#181412" strokeWidth="3" />
          <text x="55" y="56" textAnchor="middle" fill="#FFFFFF" fontFamily="Space Mono, monospace" fontWeight="700" fontSize="13">
            Y2K
          </text>
          {/* Hinge */}
          <rect x="16" y="86" width="78" height="12" rx="6" fill="#334155" stroke="#181412" strokeWidth="3.5" />
          {/* Keypad base */}
          <rect x="20" y="96" width="70" height="72" rx="12" fill="url(#razrMetal)" stroke="#181412" strokeWidth="4" />
          <circle cx="55" cy="114" r="9" fill="#38BDF8" stroke="#181412" strokeWidth="2.5" />
          {[132, 144, 156].map((y) => (
            <React.Fragment key={y}>
              <rect x="30" y={y} width="12" height="6" rx="2" fill="#1E293B" />
              <rect x="49" y={y} width="12" height="6" rx="2" fill="#1E293B" />
              <rect x="68" y={y} width="12" height="6" rx="2" fill="#1E293B" />
            </React.Fragment>
          ))}
        </svg>
      );

    case 'pink-flip':
      return (
        <svg viewBox="0 0 110 180" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="pinkRazr" x1="15" y1="10" x2="95" y2="170" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F9A8D4" />
              <stop offset="45%" stopColor="#EC4899" />
              <stop offset="100%" stopColor="#9D174D" />
            </linearGradient>
          </defs>
          <rect x="20" y="18" width="70" height="72" rx="12" fill="url(#pinkRazr)" stroke="#181412" strokeWidth="4" />
          <rect x="30" y="28" width="50" height="48" rx="6" fill="#FCE7F3" stroke="#181412" strokeWidth="3" />
          <polygon points="55,36 59,46 70,46 61,52 64,62 55,56 46,62 49,52 40,46 51,46" fill="#EC4899" />
          <rect x="16" y="86" width="78" height="12" rx="6" fill="#FDE047" stroke="#181412" strokeWidth="3.5" />
          <rect x="20" y="96" width="70" height="72" rx="12" fill="url(#pinkRazr)" stroke="#181412" strokeWidth="4" />
          <circle cx="55" cy="114" r="9" fill="#FFFFFF" stroke="#181412" strokeWidth="2.5" />
          {[132, 144, 156].map((y) => (
            <React.Fragment key={y}>
              <rect x="30" y={y} width="12" height="6" rx="2" fill="#FFFFFF" />
              <rect x="49" y={y} width="12" height="6" rx="2" fill="#FFFFFF" />
              <rect x="68" y={y} width="12" height="6" rx="2" fill="#FFFFFF" />
            </React.Fragment>
          ))}
        </svg>
      );

    case 'iced-chalice':
      return (
        <svg viewBox="0 0 130 175" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="chaliceGold" x1="20" y1="15" x2="110" y2="165" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#EAB308" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>
          <path d="M22 20H108L98 84C94 102 78 112 65 112C52 112 36 102 32 84L22 20Z" fill="url(#chaliceGold)" stroke="#181412" strokeWidth="4.5" strokeLinejoin="round" />
          <rect x="57" y="110" width="16" height="38" fill="url(#chaliceGold)" stroke="#181412" strokeWidth="4" />
          <path d="M32 158C38 144 92 144 98 158H32Z" fill="url(#chaliceGold)" stroke="#181412" strokeWidth="4.5" strokeLinejoin="round" />
          {/* Jewels */}
          <polygon points="65,42 78,60 65,78 52,60" fill="#E0F2FE" stroke="#181412" strokeWidth="3" />
          <circle cx="40" cy="48" r="6" fill="#F43F5E" stroke="#181412" strokeWidth="2.5" />
          <circle cx="90" cy="48" r="6" fill="#F43F5E" stroke="#181412" strokeWidth="2.5" />
        </svg>
      );

    case 'boombox':
      return (
        <svg viewBox="0 0 210 130" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M44 36V16H166V36" stroke="#181412" strokeWidth="8" strokeLinejoin="round" />
          <rect x="12" y="34" width="186" height="84" rx="12" fill="#CBD5E1" stroke="#181412" strokeWidth="4.5" />
          {/* Speakers */}
          <circle cx="52" cy="78" r="28" fill="#1E293B" stroke="#181412" strokeWidth="4" />
          <circle cx="52" cy="78" r="14" fill="#64748B" stroke="#181412" strokeWidth="3" />
          <circle cx="158" cy="78" r="28" fill="#1E293B" stroke="#181412" strokeWidth="4" />
          <circle cx="158" cy="78" r="14" fill="#64748B" stroke="#181412" strokeWidth="3" />
          {/* Center tape deck */}
          <rect x="86" y="46" width="38" height="22" rx="4" fill="#0EA5E9" stroke="#181412" strokeWidth="3" />
          <rect x="86" y="74" width="38" height="30" rx="4" fill="#334155" stroke="#181412" strokeWidth="3" />
          <circle cx="98" cy="89" r="5" fill="#FFFFFF" />
          <circle cx="112" cy="89" r="5" fill="#FFFFFF" />
        </svg>
      );

    case 'tag-webstepper':
      return (
        <svg viewBox="0 0 260 80" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="tagGrad" x1="0" y1="10" x2="0" y2="70" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#7C2D12" />
            </linearGradient>
          </defs>
          <rect x="8" y="12" width="244" height="56" rx="14" fill="#3E2414" stroke="#181412" strokeWidth="4.5" />
          <rect x="14" y="18" width="232" height="44" rx="10" fill="none" stroke="#FACC15" strokeWidth="2.5" />
          <text
            x="130"
            y="50"
            textAnchor="middle"
            fill="url(#tagGrad)"
            stroke="#181412"
            strokeWidth="2.5"
            fontFamily="Bricolage Grotesque, sans-serif"
            fontWeight="800"
            fontSize="26"
            letterSpacing="0.5"
          >
            THE WEBSTEPPER
          </text>
        </svg>
      );

    case 'tag-y2k':
      return (
        <svg viewBox="0 0 180 96" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="ovalChrome" x1="0" y1="10" x2="180" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>
          <ellipse cx="90" cy="48" rx="80" ry="38" fill="url(#ovalChrome)" stroke="#181412" strokeWidth="4.5" />
          <ellipse cx="90" cy="48" rx="68" ry="27" fill="none" stroke="#FFFFFF" strokeWidth="3" />
          <text
            x="90"
            y="60"
            textAnchor="middle"
            fill="#FFFFFF"
            stroke="#181412"
            strokeWidth="3.5"
            fontFamily="Bricolage Grotesque, sans-serif"
            fontWeight="800"
            fontSize="38"
            fontStyle="italic"
          >
            Y2K
          </text>
        </svg>
      );

    case 'wcb-oud-cologne':
      return (
        <svg viewBox="0 0 120 140" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="44" y="14" width="32" height="22" rx="4" fill="#1B1815" stroke="#D4AF37" strokeWidth="3" />
          <rect x="50" y="36" width="20" height="10" fill="#B8864B" />
          <rect x="24" y="46" width="72" height="80" rx="14" fill="#3B2314" stroke="#181412" strokeWidth="4" />
          <rect x="34" y="64" width="52" height="40" rx="6" fill="#FAF3E1" stroke="#D4AF37" strokeWidth="2.5" />
          <text x="60" y="83" textAnchor="middle" fill="#181412" fontSize="11" fontWeight="800">NO. 717</text>
          <text x="60" y="96" textAnchor="middle" fill="#7C5630" fontSize="8" fontWeight="700">EXTRAIT</text>
        </svg>
      );

    case 'wcb-ribbed-socks':
      return (
        <svg viewBox="0 0 140 140" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M38 22H68V78L88 94C96 100 94 114 82 118L60 122C46 124 38 114 38 100V22Z" fill="#FAF3E1" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <path d="M38 36H68M38 45H68" stroke="#0D2F8A" strokeWidth="4" />
          <path d="M74 28H102V80L118 94C124 99 122 112 112 115L92 119C82 121 74 113 74 102V28Z" fill="#EFE4CC" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <path d="M74 42H102M74 51H102" stroke="#C84B1C" strokeWidth="4" />
        </svg>
      );

    case 'wcb-modal-briefs':
      return (
        <svg viewBox="0 0 160 120" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="24" y="20" width="112" height="18" rx="4" fill="#181412" />
          <text x="80" y="33" textAnchor="middle" fill="#F3D98B" fontSize="10" fontWeight="800" letterSpacing="2">W CLUB 717</text>
          <path d="M24 38H136L142 98H98L84 74H76L62 98H18L24 38Z" fill="#2A2623" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <path d="M62 38C62 56 70 68 80 68C90 68 98 56 98 38" stroke="#574E45" strokeWidth="3" />
        </svg>
      );

    case 'wcb-cashmere-scarf':
      return (
        <svg viewBox="0 0 160 140" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M40 24C40 16 120 16 120 24V52C120 62 40 62 40 52V24Z" fill="#6B3E26" stroke="#181412" strokeWidth="4" />
          <path d="M48 48H82V118H48V48Z" fill="#8A5434" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <path d="M84 44H116V102H84V44Z" fill="#542E1B" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <path d="M52 118V130M62 118V130M72 118V130M90 102V114M102 102V114M112 102V114" stroke="#D4AF37" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'wcb-heavy-tee':
      return (
        <svg viewBox="0 0 160 150" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M54 20L20 40L32 72L48 64V132H112V64L128 72L140 40L106 20C98 32 62 32 54 20Z" fill="#1F1D1B" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <text x="80" y="78" textAnchor="middle" fill="#FAF3E1" fontSize="14" fontWeight="900">W CLUB</text>
          <text x="80" y="93" textAnchor="middle" fill="#FF9C59" fontSize="9" fontWeight="800">EST. 717</text>
        </svg>
      );

    case 'wcb-long-sleeve':
      return (
        <svg viewBox="0 0 180 150" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M64 20L24 38L10 112L30 116L48 64V132H132V64L150 116L170 112L156 38L116 20C108 32 72 32 64 20Z" fill="#E8DFCE" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <text x="90" y="76" textAnchor="middle" fill="#181412" fontSize="12" fontWeight="900">IMPRINT</text>
          <path d="M66 88H114" stroke="#0D2F8A" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case 'wcb-mesh-shorts':
      return (
        <svg viewBox="0 0 160 130" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="30" y="18" width="100" height="16" rx="4" fill="#0D2F8A" stroke="#181412" strokeWidth="3.5" />
          <path d="M30 34H130L140 112H88L80 76L72 112H20L30 34Z" fill="#1E3A8A" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <path d="M74 28V48M86 28V48" stroke="#FAF3E1" strokeWidth="3" strokeLinecap="round" />
          <path d="M26 104H72M88 104H134" stroke="#F3D98B" strokeWidth="4" />
        </svg>
      );

    case 'wcb-hoop-shoes':
      return (
        <svg viewBox="0 0 170 120" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M26 24H70L88 58L134 64C146 66 154 76 154 88V96H22V34C22 28 24 24 26 24Z" fill="#C84B1C" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <path d="M22 86H154V100C154 104 150 108 144 108H28C24 108 22 105 22 100V86Z" fill="#FAF3E1" stroke="#181412" strokeWidth="4" />
          <path d="M72 44H86M78 54H94M86 64H102" stroke="#FAF3E1" strokeWidth="3.5" strokeLinecap="round" />
          <text x="50" y="72" textAnchor="middle" fill="#FAF3E1" fontSize="13" fontWeight="900">717</text>
        </svg>
      );

    case 'wcb-archive-bomber':
      return (
        <svg viewBox="0 0 180 150" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M62 22L24 40L14 112L36 116L50 68V130H130V68L144 116L166 112L156 40L118 22H62Z" fill="#2A1C15" stroke="#181412" strokeWidth="4" strokeLinejoin="round" />
          <path d="M90 22V130" stroke="#D4AF37" strokeWidth="3.5" />
          <rect x="50" y="122" width="80" height="10" rx="2" fill="#181412" />
          <rect x="64" y="54" width="18" height="18" rx="4" fill="#D4AF37" />
        </svg>
      );

    case 'glint-burst':
    default:
      return (
        <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <g className="animate-glint" style={{ transformOrigin: '50px 50px' }}>
            <path
              d="M50 4L59 41L96 50L59 59L50 96L41 59L4 50L41 41L50 4Z"
              fill="#FFFFFF"
              stroke="#1D4ED8"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <circle cx="50" cy="50" r="8" fill="#BAE6FD" />
          </g>
        </svg>
      );
  }
};
