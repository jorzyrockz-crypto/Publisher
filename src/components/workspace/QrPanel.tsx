import React from 'react';
import { ExternalLink, QrCode } from 'lucide-react';
import { usePublisher } from '../../context/PublisherContext';
import type { QRElement } from '../../types/publisher';

/**
 * A QR code, in the drawer.
 *
 * Step 2 of `docs/inspector-map.md`. A QR element is a value, an ink and a paper — there is no reason for that to
 * be the one thing a drawer cannot do, and getting the link wrong (the usual mistake) meant crossing the screen
 * to fix it while the code sat under the panel.
 *
 * The content field is a textarea, not an input: a vCard or a Wi-Fi string is a sentence, and a single-line box
 * hides most of it. It commits on every keystroke rather than on blur, because the code redraws as you type and
 * that live feedback is the whole point of editing it here.
 */

const CARD = 'space-y-2 p-2.5 rounded-[10px] border border-[#e5e9ee] bg-[#f8fafb]';
const LABEL = 'block text-[10.5px] font-bold uppercase tracking-[0.09em] text-[#6a7682] mb-1';

/** The four things people actually encode, each a working example rather than a placeholder. */
const PRESETS = [
  { label: 'URL', value: 'https://example.com', hint: 'A web address' },
  { label: 'Wi-Fi', value: 'WIFI:T:WPA;S:GuestWiFi;P:password;;', hint: 'Join a network' },
  { label: 'Email', value: 'mailto:hello@example.com', hint: 'Send an email' },
  { label: 'Phone', value: 'tel:+15551234567', hint: 'Call a number' },
] as const;

const Card: React.FC<{ title: string; children: React.ReactNode; hint?: string }> = ({
  title,
  children,
  hint,
}) => (
  <div className="space-y-1.5">
    <p className={LABEL}>{title}</p>
    <div className={CARD}>{children}</div>
    {hint && <p className="text-[10px] leading-snug text-[#9aa4af]">{hint}</p>}
  </div>
);

export const QrPanel: React.FC<{ qr: QRElement }> = ({ qr }) => {
  const { updateElement, openColourControl } = usePublisher();

  const value = qr.value ?? '';
  const isLink = /^https?:\/\//i.test(value.trim());

  const swatch = (role: 'fgColor' | 'bgColor', label: string) => (
    <button
      type="button"
      onClick={() =>
        openColourControl({ kind: 'qr', elementId: qr.id, role, label: `${label} colour` })
      }
      className="flex min-w-0 items-center gap-1.5 rounded-[7px] border border-[#e5e9ee] bg-white px-1.5 py-1 text-[10.5px] font-semibold text-[#4a5661] transition cursor-pointer hover:bg-[#f4f2ff] hover:text-[#5c4bb8]"
      title={`${label} — smart colours`}
    >
      <span
        aria-hidden="true"
        className="h-3.5 w-3.5 flex-shrink-0 rounded-full border border-black/15"
        style={{ backgroundColor: String(qr[role] ?? (role === 'fgColor' ? '#000000' : '#ffffff')) }}
      />
      <span className="truncate">{label}</span>
    </button>
  );

  return (
    <div className="space-y-3">
      <Card title="What it says" hint="The code redraws as you type.">
        <textarea
          rows={3}
          value={value}
          onChange={(event) => updateElement(qr.id, { value: event.target.value })}
          placeholder="https://example.com"
          aria-label="QR content"
          className="w-full resize-y rounded-[7px] border border-[#e5e9ee] bg-white px-2 py-1.5 text-[11px] font-medium text-[#161a22] outline-none focus:border-[#b3a4f2]"
        />
        <div className="grid grid-cols-4 gap-1">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => updateElement(qr.id, { value: preset.value })}
              className="h-7 rounded-[7px] border border-[#e5e9ee] bg-white text-[10px] font-semibold text-[#4a5661] transition cursor-pointer hover:bg-[#f4f2ff] hover:text-[#5c4bb8]"
              title={preset.hint}
            >
              {preset.label}
            </button>
          ))}
        </div>
        {isLink && (
          <a
            href={value.trim()}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-[10.5px] font-semibold text-[#5c4bb8] hover:underline"
          >
            <ExternalLink size={10} /> Test this link
          </a>
        )}
      </Card>

      <Card title="Ink & paper" hint="Scan it after changing these: a pale code on a pale page will not read.">
        <div className="grid grid-cols-2 gap-1.5">
          {swatch('fgColor', 'Ink')}
          {swatch('bgColor', 'Paper')}
        </div>
      </Card>

      <p className="flex items-center gap-1 text-[10px] leading-snug text-[#9aa4af]">
        <QrCode size={10} /> Size and position are in Position &amp; size, above.
      </p>
    </div>
  );
};
