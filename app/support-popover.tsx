'use client';

import type { RefObject } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Code2, Info, X } from 'lucide-react';
import { useLanguage } from './i18n';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; container: RefObject<HTMLElement | null> };

export default function SupportPopover({ open, onOpenChange, container }: Props) {
  const { c } = useLanguage();
  return <div className="support-group">
    <a className="support-button glass" href="https://buymeacoffee.com/ks07" target="_blank" rel="noopener noreferrer"><span className="support-label">Buy me a Chamomile Tea</span><span aria-hidden="true">🍵</span></a>
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger className={`support-info glass ${open ? 'selected' : ''}`} aria-label={c.support.trigger}><Info size={18}/></Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Positioner className="sound-positioner" data-popup-positioner side="top" align="end" sideOffset={12} collisionPadding={12}>
          <Popover.Popup className="support-popover glass" aria-label={c.support.popup}>
            <div className="support-content">
              <div className="support-heading"><span className="eyebrow">{c.support.eyebrow}</span><Popover.Close className="icon-button" aria-label={c.support.close}><X size={18}/></Popover.Close></div>
              <Popover.Title>{c.support.title}</Popover.Title>
              <Popover.Description>{c.support.description}</Popover.Description>
              <p>{c.support.first}</p>
              <p>{c.support.secondStart}<strong>{c.support.secondStrong}</strong>{c.support.secondEnd}</p>
              <p className="support-thanks">{c.support.thanks} <span aria-hidden="true">🍵</span></p>
              <div className="support-socials"><a href="https://github.com/kessbrekker" target="_blank" rel="noopener noreferrer">GitHub ↗</a><a href="https://instagram.com/schumisaid" target="_blank" rel="noopener noreferrer">Instagram ↗</a><a href="https://www.linkedin.com/in/kessbrekker/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a></div>
              <a className="support-source" href="https://github.com/kessbrekker/voidthinks" target="_blank" rel="noopener noreferrer"><Code2 size={16}/><span>Open Source <span className="source-version">· v{process.env.NEXT_PUBLIC_APP_VERSION} · {process.env.NEXT_PUBLIC_APP_COMMIT}</span></span><span aria-hidden="true">↗</span></a>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}
