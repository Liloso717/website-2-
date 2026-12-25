/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense } from 'react';
import { ModalType } from '../types';
import { GlassStarLoader } from './GlassStarLoader';
import { AppErrorBoundary } from './AppErrorBoundary';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const DressUpStudio = lazyWithRetry(() =>
  import('../dressup/DressUpStudio').then((m) => ({
    default: m.DressUpStudio,
  }))
);

interface MerchShopModalProps {
  activeOutfitId?: string;
  onSelectOutfit?: (outfitId: string) => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: () => void;
  onQuickDropSignup?: (email: string) => Promise<void>;
  initialBagOpen?: boolean;
  bagOpenSeq?: number;
  initialTryOnItemId?: string | null;
  tryOnSeq?: number;
  isStudioFullscreen?: boolean;
  onToggleStudioFullscreen?: (fullscreen: boolean) => void;
  onAdvertiseBrand?: () => void;
  hasProfile?: boolean;
  isVipMember?: boolean;
  defaultCustomerName?: string;
  defaultCustomerEmail?: string;
  currentUser?: { uid: string; displayName?: string | null } | null;
  memberHandle?: string;
  profileWinsCount?: number;
  onSignInGoogle?: () => Promise<void>;
}

export const MerchShopModal: React.FC<MerchShopModalProps> = React.memo(({
  onNavigateModal,
  initialBagOpen = false,
  bagOpenSeq = 0,
  initialTryOnItemId = null,
  tryOnSeq = 0,
  isStudioFullscreen = false,
  onToggleStudioFullscreen,
  onAdvertiseBrand,
  defaultCustomerName,
  defaultCustomerEmail,
  currentUser,
  memberHandle,
  profileWinsCount = 0,
  onSignInGoogle,
}) => {
  return (
    <div className={isStudioFullscreen ? 'w-full h-full' : 'space-y-2 sm:space-y-3'}>
      <AppErrorBoundary compact>
        <Suspense
          fallback={
            <div className="w-full h-[64dvh] min-h-[460px] rounded-2xl border border-[#E5C158]/40 bg-[#F4EEE0] flex flex-col items-center justify-center">
              <GlassStarLoader size="lg" tone="light" label="Loading Storefront" />
            </div>
          }
        >
          <DressUpStudio
            initialMode={initialBagOpen ? 'lookbook' : undefined}
            initialLookbookTab={initialBagOpen ? 'locker' : undefined}
            bagOpenSeq={bagOpenSeq}
            initialTryOnItemId={initialTryOnItemId}
            tryOnSeq={tryOnSeq}
            isFullscreen={isStudioFullscreen}
            onFullscreenChange={onToggleStudioFullscreen}
            onAdvertiseBrand={onAdvertiseBrand}
            onOpenSocialApp={() => {
              onToggleStudioFullscreen?.(false);
              onNavigateModal('media');
            }}
            currentUser={currentUser}
            memberDisplayName={defaultCustomerName}
            memberEmail={defaultCustomerEmail}
            memberHandle={memberHandle}
            profileWinsCount={profileWinsCount}
            onSignInGoogle={onSignInGoogle}
          />
        </Suspense>
      </AppErrorBoundary>
    </div>
  );
});
