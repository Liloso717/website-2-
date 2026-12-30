/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { DollarSign, Megaphone, ShieldCheck } from 'lucide-react';
import {
  AD_DEFAULT_COUNT,
  AD_DEFAULT_HOURS,
  AD_DURATION_OPTIONS,
  AD_MAX_COUNT,
  AD_MAX_HOURS,
  AD_MIN_COUNT,
  AD_MIN_HOURS,
  AD_MAX_PRICE_USD,
  AD_MIN_PRICE_USD,
  AD_PACKAGES,
  adCashAppLink,
  adMinTotalUsd,
  cleanAdBrandLink,
  formatAdHours,
  type AdPackage,
} from '../../config/advertise';
import { submitAdRequest } from '../../services/adRequests';
import { playIpodSound } from '../../utils/ipodSounds';
import { CrinkledNotebookScrap } from './PaperDecor';

/** Pay to advertise your music or brand on the website — $500 / $1,500 / $3,000 tiers, 2hr max. */
export function AdvertiseSection() {
  const [pkg, setPkg] = useState<AdPackage>(AD_PACKAGES[0]);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [brandLink, setBrandLink] = useState('');
  const [message, setMessage] = useState('');
  const [amount, setAmount] = useState(String(AD_PACKAGES[0].minPriceUsd));
  const [adCount, setAdCount] = useState(String(AD_DEFAULT_COUNT));
  const [durationHours, setDurationHours] = useState<number>(AD_DEFAULT_HOURS);
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [ref, setRef] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isTakeover = pkg.exclusiveTakeover;
  const adsCount = isTakeover ? 1 : Math.round(Number(adCount));
  const adsValid = isTakeover || (Number.isFinite(adsCount) && adsCount >= AD_MIN_COUNT && adsCount <= AD_MAX_COUNT);
  const minTotalUsd = adMinTotalUsd(pkg.tierUsd, adsValid ? adsCount : AD_DEFAULT_COUNT);
  const amountUsd = Math.round(Number(amount));
  const amountValid =
    Number.isFinite(amountUsd) && adsValid && amountUsd >= minTotalUsd && amountUsd <= AD_MAX_PRICE_USD;
  const hoursValid = Number.isFinite(durationHours) && durationHours >= AD_MIN_HOURS && durationHours <= AD_MAX_HOURS;
  const brandLinkValid = Boolean(cleanAdBrandLink(brandLink));
  const todayKey = new Date().toLocaleDateString('en-CA');
  const startInPast =
    (startDate !== '' && startDate < todayKey) ||
    (startDate === todayKey && startTime !== '' &&
      new Date(`${startDate}T${startTime}:00`).getTime() < Date.now()) ||
    (startDate === '' && startTime !== '' &&
      new Date(`${todayKey}T${startTime}:00`).getTime() < Date.now());
  const valid =
    name.trim().length > 0 &&
    contact.trim().length > 3 &&
    brandLinkValid &&
    !startInPast &&
    amountValid &&
    adsValid &&
    hoursValid;

  const selectPackage = (nextPkg: AdPackage) => {
    playIpodSound('click');
    setPkg(nextPkg);
    const nextCount = nextPkg.exclusiveTakeover ? 1 : Math.min(AD_MAX_COUNT, Math.max(AD_MIN_COUNT, Math.round(Number(adCount)) || 1));
    if (nextPkg.exclusiveTakeover) setAdCount('1');
    const nextMin = adMinTotalUsd(nextPkg.tierUsd, nextCount);
    setAmount(String(nextMin));
  };

  const handleCountChange = (raw: string) => {
    setAdCount(raw);
    const parsed = Math.round(Number(raw));
    if (Number.isFinite(parsed) && parsed >= AD_MIN_COUNT && parsed <= AD_MAX_COUNT) {
      const nextMin = adMinTotalUsd(pkg.tierUsd, parsed);
      if (Math.round(Number(amount)) < nextMin) {
        setAmount(String(nextMin));
      }
    }
  };

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const id = await submitAdRequest({
        name,
        contact,
        brandLink,
        packageId: pkg.id,
        packageName: pkg.name,
        tierUsd: pkg.tierUsd,
        priceUsd: amountUsd,
        adCount: adsCount,
        durationHours,
        exclusiveTakeover: pkg.exclusiveTakeover,
        startDate,
        startTime,
        message,
      });
      playIpodSound('confirm');
      setRef(id);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not send that right now — check your connection and try again.'
      );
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
          $500 · $1,500 · $3,000 Website Ad Tiers (2 hr max)
        </h4>
        <p className="text-xs text-[#57534E] mt-1">
          Minimum cost to advertise is ${AD_MIN_PRICE_USD.toLocaleString()} firm. Every ad space runs for up to {AD_MAX_HOURS} hours max. The $3,000 tier is a full Ad-Block Takeover — zero competing ads and no other tiers or sponsors can appear while live.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {AD_PACKAGES.map((p) => {
          const selected = pkg.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => selectPackage(p)}
              className={`text-left rounded-2xl p-3.5 border cursor-pointer transition-colors flex flex-col justify-between gap-1.5 ${
                selected
                  ? p.exclusiveTakeover
                    ? 'bg-[#141311] text-white border-[#D9AB4E] ring-2 ring-[#D9AB4E]/45'
                    : 'bg-[#0C3A3D] text-white border-[#0C3A3D]'
                  : p.exclusiveTakeover
                    ? 'bg-[#FBF5E6] text-[#141311] border-[#D9AB4E]/60 hover:bg-[#F5EBD2]'
                    : 'bg-[#F5F4F0] text-[#141311] border-black/10 hover:bg-[#ECE9E1]'
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-extrabold">{p.name}</span>
                  <span className="text-sm font-black tabular-nums">${p.tierUsd.toLocaleString()}</span>
                </div>
                {p.badge && (
                  <div
                    className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-[0.1em] ${
                      selected ? 'bg-[#D9AB4E] text-[#141311]' : 'bg-[#141311] text-[#F7DF94]'
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    <span>{p.badge}</span>
                  </div>
                )}
                <div
                  className={`text-[11px] font-semibold mt-1.5 ${
                    selected ? (p.exclusiveTakeover ? 'text-[#F7DF94]' : 'text-teal-200') : 'text-[#78716C]'
                  }`}
                >
                  {p.placement}
                </div>
                <div className={`text-xs mt-1 leading-snug ${selected ? 'text-white/85' : 'text-[#57534E]'}`}>
                  {p.detail}
                </div>
              </div>
              <div
                className={`text-[11px] font-mono font-bold pt-1 border-t ${
                  selected ? 'border-white/15 text-white/80' : 'border-black/8 text-[#57534E]'
                }`}
              >
                Max {p.maxHours} hrs · {p.exclusiveTakeover ? 'No other sponsors' : 'Shared slot'}
              </div>
            </button>
          );
        })}
      </div>

      {ref ? (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#57534E]">
            Request in (Ref {ref}) — {pkg.name}, {formatAdHours(durationHours)}
            {isTakeover ? ' (exclusive takeover, zero competing ads)' : `, ${adsCount} ${adsCount === 1 ? 'ad' : 'ads'}`}
            {startDate ? ` on ${startDate}` : ''}
            {startTime ? ` at ${startTime}` : ''}. This is a request, not live yet — pay ${amountUsd.toLocaleString()} on Cash App ($thewclubbiggsllc) and Biggs activates it once payment is confirmed:
          </div>
          <a
            href={adCashAppLink(amountUsd, pkg.tierUsd, adsCount)}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] rounded-2xl bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] text-sm font-black cursor-pointer inline-flex items-center justify-center gap-1.5 no-underline"
          >
            <DollarSign className="w-4 h-4 stroke-[2.75]" />
            {`Pay on Cash App · $${amountUsd.toLocaleString()}`}
          </a>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name / artist / brand *" aria-label="Your name or brand" className={inputCls} />
            <input required maxLength={150} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Email or phone *" aria-label="Contact email or phone" className={inputCls} />
          </div>
          <div>
            <input required maxLength={240} value={brandLink} onChange={(e) => setBrandLink(e.target.value)} placeholder="Link to your music / brand *" aria-label="Link to your music or brand" className={inputCls} />
            {brandLink.trim() !== '' && !brandLinkValid && (
              <span className="text-xs font-semibold text-rose-800">That link doesn’t look right — use a full link like https://yourbrand.com.</span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {isTakeover ? (
              <div className="rounded-xl bg-[#141311] text-white px-3.5 py-2.5 flex flex-col justify-center">
                <span className="text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[#F7DF94]">
                  $3,000 Full Ad-Block Takeover
                </span>
                <span className="text-xs text-white/85 mt-0.5">
                  Exclusive block — zero competing ads, no other tiers or sponsors appear.
                </span>
              </div>
            ) : (
              <label className="block">
                <span className="text-xs font-bold text-[#141311]">How many ad slots? ({AD_MIN_COUNT}–{AD_MAX_COUNT})</span>
                <input required type="number" inputMode="numeric" min={AD_MIN_COUNT} max={AD_MAX_COUNT} step={1} value={adCount} onChange={(e) => handleCountChange(e.target.value)} placeholder="1" aria-label="How many ad slots" className={`${inputCls} mt-1`} />
                {!adsValid && adCount !== '' && (
                  <span className="text-xs font-semibold text-rose-800">Pick {AD_MIN_COUNT}–{AD_MAX_COUNT} ads.</span>
                )}
              </label>
            )}
            <label className="block">
              <span className="text-xs font-bold text-[#141311]">
                Total price (USD) — ${minTotalUsd.toLocaleString()} minimum for this tier
              </span>
              <input required type="number" inputMode="numeric" min={minTotalUsd} max={AD_MAX_PRICE_USD} step={50} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(minTotalUsd)} aria-label={`Total price in US dollars, ${minTotalUsd} minimum, ${AD_MAX_PRICE_USD} maximum`} className={`${inputCls} mt-1`} />
              {!amountValid && amount !== '' && (
                <span className="text-xs font-semibold text-rose-800">
                  {amountUsd > AD_MAX_PRICE_USD
                    ? `Top amount is $${AD_MAX_PRICE_USD.toLocaleString()} — enter that or less.`
                    : `Minimum for ${pkg.name} is $${minTotalUsd.toLocaleString()} firm.`}
                </span>
              )}
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="block">
              <span className="text-xs font-bold text-[#141311]">Ad space duration (2 hr max)</span>
              <div className="grid grid-cols-3 gap-1.5 mt-1">
                {AD_DURATION_OPTIONS.map((opt) => {
                  const active = durationHours === opt.hours;
                  return (
                    <button
                      key={opt.hours}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        setDurationHours(opt.hours);
                      }}
                      className={`min-h-[44px] rounded-xl text-xs font-bold border cursor-pointer transition-colors px-1.5 ${
                        active
                          ? 'bg-[#141311] text-white border-[#141311]'
                          : 'bg-[#F5F4F0] text-[#141311] border-black/10 hover:bg-[#EAE7DF]'
                      }`}
                    >
                      {opt.hours === 2 ? '2 hrs max' : opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="block">
              <span className="text-xs font-bold text-[#141311]">Start date</span>
              <input type="date" min={todayKey} value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-label="Start date" className={`${inputCls} mt-1`} />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-[#141311]">Start time</span>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} aria-label="Start time" className={`${inputCls} mt-1`} />
            </label>
          </div>
          {startInPast && (
            <div className="text-xs font-semibold text-rose-800">That start is in the past — pick a future date/time.</div>
          )}
          <textarea rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What should the ad say? (optional)" aria-label="Ad message" className={`${inputCls} py-2.5 resize-y`} />
          <button
            type="button"
            disabled={!valid || busy}
            onClick={() => void submit()}
            className="w-full min-h-[48px] rounded-2xl bg-[#141311] hover:bg-black disabled:opacity-50 text-white text-sm font-black cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Megaphone className="w-4 h-4" />
            {busy
              ? 'Sending...'
              : `${pkg.name} · ${formatAdHours(durationHours)} · $${amountValid ? amountUsd.toLocaleString() : minTotalUsd.toLocaleString()}`}
          </button>
        </div>
      )}
      {error && (
        <div className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-300 rounded-xl px-3 py-2">{error}</div>
      )}
    </CrinkledNotebookScrap>
  );
}
