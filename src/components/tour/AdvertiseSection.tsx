/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { DollarSign, Megaphone } from 'lucide-react';
import { AD_DEFAULT_COUNT, AD_DEFAULT_DAYS, AD_MAX_COUNT, AD_MAX_DAYS, AD_MIN_COUNT, AD_MIN_DAYS, AD_MIN_PRICE_USD, AD_PACKAGES, adCashAppLink, adMinTotalUsd, type AdPackage } from '../../config/advertise';
import { submitAdRequest } from '../../services/adRequests';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrinkledNotebookScrap } from './PaperDecor';

/** Pay to advertise your music or brand on the website — packages, form, payment. */
export function AdvertiseSection() {
  const [pkg, setPkg] = useState<AdPackage>(AD_PACKAGES[0]);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [brandLink, setBrandLink] = useState('');
  const [message, setMessage] = useState('');
  const [amount, setAmount] = useState(String(AD_MIN_PRICE_USD));
  const [adCount, setAdCount] = useState(String(AD_DEFAULT_COUNT));
  const [days, setDays] = useState(String(AD_DEFAULT_DAYS));
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [ref, setRef] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const adsCount = Math.round(Number(adCount));
  const adsValid = Number.isFinite(adsCount) && adsCount >= AD_MIN_COUNT && adsCount <= AD_MAX_COUNT;
  const minTotalUsd = adMinTotalUsd(adsValid ? adsCount : AD_DEFAULT_COUNT);
  const amountUsd = Math.round(Number(amount));
  const amountValid = Number.isFinite(amountUsd) && adsValid && amountUsd >= minTotalUsd;
  const daysCount = Math.round(Number(days));
  const daysValid = Number.isFinite(daysCount) && daysCount >= AD_MIN_DAYS && daysCount <= AD_MAX_DAYS;
  const valid = name.trim().length > 0 && contact.trim().length > 3 && brandLink.trim().length > 3 && amountValid && adsValid && daysValid;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const id = await submitAdRequest({
        name, contact, brandLink,
        packageId: pkg.id, packageName: pkg.name, priceUsd: amountUsd, adCount: adsCount, days: daysCount, startDate, startTime, message,
      });
      playIpodSound('confirm');
      setRef(id);
    } catch {
      setError('Could not send that right now — check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const pay = () => {
    if (!ref || busy) return;
    window.open(adCashAppLink(amountUsd, adsCount), '_blank', 'noopener,noreferrer');
    return;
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
          From $1,500 per ad · flexible pricing, days &amp; time — $1,500 per ad minimum, firm. Pick a spot, name your price and how long, drop your link, pay — Biggs puts you up in the house.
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
              <span className="text-sm font-black tabular-nums">From ${p.minPriceUsd.toLocaleString()} per ad<span className="text-[11px] font-semibold opacity-70"> · flexible days</span></span>
            </div>
            <div className={`text-[11px] font-semibold mt-0.5 ${pkg.id === p.id ? 'text-teal-200' : 'text-[#78716C]'}`}>{p.placement}</div>
            <div className={`text-xs mt-1 ${pkg.id === p.id ? 'text-white/85' : 'text-[#57534E]'}`}>{p.detail}</div>
          </button>
        ))}
      </div>

      {ref ? (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#57534E]">
            Request in (Ref {ref}) — {adsCount} {adsCount === 1 ? 'ad' : 'ads'}, {daysCount} {daysCount === 1 ? 'day' : 'days'}{startDate ? ` from ${startDate}` : ''}{startTime ? ` at ${startTime}` : ''}. Pay ${amountUsd.toLocaleString()} on Cash App to lock your {pkg.name} spot:
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={pay}
            className="w-full min-h-[48px] rounded-2xl bg-[#00D632] hover:bg-[#00BE2C] disabled:opacity-60 text-[#052E16] text-sm font-black cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <DollarSign className="w-4 h-4 stroke-[2.75]" />
            {`Pay on Cash App · $${amountUsd.toLocaleString()}`}
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name / artist / brand *" aria-label="Your name or brand" className={inputCls} />
            <input required maxLength={150} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Email or phone *" aria-label="Contact email or phone" className={inputCls} />
          </div>
          <input required maxLength={240} value={brandLink} onChange={(e) => setBrandLink(e.target.value)} placeholder="Link to your music / brand *" aria-label="Link to your music or brand" className={inputCls} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-xs font-bold text-[#141311]">How many ads? ({AD_MIN_COUNT}–{AD_MAX_COUNT})</span>
              <input required type="number" inputMode="numeric" min={AD_MIN_COUNT} max={AD_MAX_COUNT} step={1} value={adCount} onChange={(e) => setAdCount(e.target.value)} placeholder="1" aria-label="How many ads" className={`${inputCls} mt-1`} />
              {!adsValid && adCount !== '' && (
                <span className="text-xs font-semibold text-rose-800">Pick {AD_MIN_COUNT}–{AD_MAX_COUNT} ads.</span>
              )}
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#141311]">Your total price (USD) — flexible, $1,500 per ad minimum, firm</span>
              <input required type="number" inputMode="numeric" min={minTotalUsd} step={50} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(minTotalUsd)} aria-label="Your total price in US dollars, 1500 per ad minimum" className={`${inputCls} mt-1`} />
              {!amountValid && amount !== '' && (
                <span className="text-xs font-semibold text-rose-800">Minimum is ${minTotalUsd.toLocaleString()} firm — $1,500 per ad, nothing under that.</span>
              )}
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="block">
              <span className="text-xs font-bold text-[#141311]">How many days? ({AD_MIN_DAYS}–{AD_MAX_DAYS})</span>
              <input required type="number" inputMode="numeric" min={AD_MIN_DAYS} max={AD_MAX_DAYS} step={1} value={days} onChange={(e) => setDays(e.target.value)} placeholder="7" aria-label="How many days" className={`${inputCls} mt-1`} />
              {!daysValid && days !== '' && (
                <span className="text-xs font-semibold text-rose-800">Pick {AD_MIN_DAYS}–{AD_MAX_DAYS} days.</span>
              )}
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#141311]">Start date (flexible)</span>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-label="Start date, flexible" className={`${inputCls} mt-1`} />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#141311]">Start time (flexible)</span>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} aria-label="Start time, flexible" className={`${inputCls} mt-1`} />
            </label>
          </div>
          <textarea rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What should the ad say? (optional)" aria-label="Ad message" className={`${inputCls} py-2.5 resize-y`} />
          <button
            type="button"
            disabled={!valid || busy}
            onClick={() => void submit()}
            className="w-full min-h-[48px] rounded-2xl bg-[#141311] hover:bg-black disabled:opacity-50 text-white text-sm font-black cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Megaphone className="w-4 h-4" />
            {busy ? 'Sending...' : `Advertise · ${pkg.name} · ${adsValid ? adsCount : 1} ${adsCount === 1 ? 'ad' : 'ads'} · $${amountValid ? amountUsd.toLocaleString() : minTotalUsd.toLocaleString()}+`}
          </button>
        </div>
      )}
      {error && (
        <div className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-300 rounded-xl px-3 py-2">{error}</div>
      )}
    </CrinkledNotebookScrap>
  );
}
