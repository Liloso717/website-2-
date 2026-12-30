/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CheckCircle2, DollarSign, Megaphone } from 'lucide-react';
import { AD_PACKAGES, type AdPackage } from '../../config/advertise';
import { submitAdRequest } from '../../services/adRequests';
import { createUgcTransfer } from '../../services/ugcTransfers';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrinkledNotebookScrap } from './PaperDecor';

/** Pay to advertise your music or brand on the website — packages, form, payment. */
export function AdvertiseSection() {
  const [pkg, setPkg] = useState<AdPackage>(AD_PACKAGES[0]);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [brandLink, setBrandLink] = useState('');
  const [message, setMessage] = useState('');
  const [ref, setRef] = useState<string | null>(null);
  const [paid, setPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = name.trim().length > 0 && contact.trim().length > 3 && brandLink.trim().length > 3;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const id = await submitAdRequest({
        name, contact, brandLink,
        packageId: pkg.id, packageName: pkg.name, priceUsd: pkg.priceUsd, message,
      });
      playIpodSound('confirm');
      setRef(id);
    } catch {
      setError('Could not send that right now — check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const pay = async () => {
    if (!ref || busy) return;
    if (pkg.paymentLink) {
      window.open(pkg.paymentLink, '_blank', 'noopener,noreferrer');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'advertiser';
      await createUgcTransfer({
        transferType: 'pay',
        amountUsd: pkg.priceUsd,
        note: `Advertise: ${pkg.name} · Ref ${ref}`.slice(0, 150),
        fromProfileId: `advertiser_${slug}_${Date.now().toString(36).slice(-4)}`,
        fromName: name.trim(),
        fromHandle: `@${slug}`,
        toProfileId: 'mrbiggs717o_artist',
        toName: 'Mrbiggs717o',
        toHandle: '@mrbiggs717o',
      });
      playIpodSound('confirm');
      setPaid(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send payment right now.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full min-h-[44px] bg-[#F5F4F0] rounded-xl px-3.5 text-sm font-medium text-[#141311] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#141311]/20';

  return (
    <CrinkledNotebookScrap className="space-y-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78716C]">
          Advertise with Biggs
        </div>
        <h4 className="text-lg font-bold text-[#141311] mt-0.5" style={{ fontFamily: 'var(--font-heading)' }}>
          Pay to put your music or brand on the website
        </h4>
        <p className="text-xs text-[#57534E] mt-1">
          Pick a spot, drop your link, pay — Biggs puts you up in the house.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {AD_PACKAGES.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPkg(p)}
            className={`text-left rounded-2xl p-3.5 border cursor-pointer transition-colors ${
              pkg.id === p.id
                ? 'bg-[#0C3A3D] text-white border-[#0C3A3D]'
                : 'bg-[#F5F4F0] text-[#141311] border-black/10 hover:bg-[#ECE9E1]'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-extrabold">{p.name}</span>
              <span className="text-sm font-black tabular-nums">${p.priceUsd}<span className="text-[11px] font-semibold opacity-70"> / {p.days} days</span></span>
            </div>
            <div className={`text-[11px] font-semibold mt-0.5 ${pkg.id === p.id ? 'text-teal-200' : 'text-[#78716C]'}`}>{p.placement}</div>
            <div className={`text-xs mt-1 ${pkg.id === p.id ? 'text-white/85' : 'text-[#57534E]'}`}>{p.detail}</div>
          </button>
        ))}
      </div>

      {paid ? (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-4 flex items-center gap-3">
          <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
          <div className="text-sm font-bold text-emerald-900">
            Paid ${pkg.priceUsd} — {pkg.name} is booked. Ref {ref}. Biggs will put your ad up.
          </div>
        </div>
      ) : ref ? (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#57534E]">
            Request in (Ref {ref}). Pay ${pkg.priceUsd} to lock your {pkg.name} spot:
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void pay()}
            className="w-full min-h-[48px] rounded-2xl bg-[#00D632] hover:bg-[#00BE2C] disabled:opacity-60 text-[#052E16] text-sm font-black cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <DollarSign className="w-4 h-4 stroke-[2.75]" />
            {busy ? 'Sending Payment...' : `Pay Mrbiggs717o · $${pkg.priceUsd}`}
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name / artist / brand *" aria-label="Your name or brand" className={inputCls} />
            <input required maxLength={150} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Email or phone *" aria-label="Contact email or phone" className={inputCls} />
          </div>
          <input required maxLength={240} value={brandLink} onChange={(e) => setBrandLink(e.target.value)} placeholder="Link to your music / brand *" aria-label="Link to your music or brand" className={inputCls} />
          <textarea rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What should the ad say? (optional)" aria-label="Ad message" className={`${inputCls} py-2.5 resize-y`} />
          <button
            type="button"
            disabled={!valid || busy}
            onClick={() => void submit()}
            className="w-full min-h-[48px] rounded-2xl bg-[#141311] hover:bg-black disabled:opacity-50 text-white text-sm font-black cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Megaphone className="w-4 h-4" />
            {busy ? 'Sending...' : `Advertise · ${pkg.name} · $${pkg.priceUsd}`}
          </button>
        </div>
      )}
      {error && (
        <div className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-300 rounded-xl px-3 py-2">{error}</div>
      )}
    </CrinkledNotebookScrap>
  );
}
