'use client';

import type { RefObject } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Code2, Info, X } from 'lucide-react';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; container: RefObject<HTMLElement | null> };

export default function SupportPopover({ open, onOpenChange, container }: Props) {
  return <div className="support-group">
    <a className="support-button glass" href="https://buymeacoffee.com/ks07" target="_blank" rel="noopener noreferrer"><span className="support-label">Buy me a Chamomile Tea</span><span aria-hidden="true">🍵</span></a>
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger className={`support-info glass ${open ? 'selected' : ''}`} aria-label="Bu projeye neden destek olmalısın?"><Info size={18}/></Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Positioner className="sound-positioner" data-popup-positioner side="top" align="end" sideOffset={12} collisionPadding={12}>
          <Popover.Popup className="support-popover glass" aria-label="Bu küçük alanın arkasında">
            <div className="support-content">
              <div className="support-heading"><span className="eyebrow">REKLAMSIZ · AÇIK KAYNAK</span><Popover.Close className="icon-button" aria-label="Destek bilgisini kapat"><X size={18}/></Popover.Close></div>
              <Popover.Title>Bu küçük alanın arkasında.</Popover.Title>
              <Popover.Description>void’i, nefes alıp çalışabileceğin sakin bir köşe olsun diye yapıyorum.</Popover.Description>
              <p>Burada reklam yok, ücretli üyelik yok. Proje tamamen açık kaynak; kullanımından gelir elde etmiyorum. Bu alanın gelişmesi ve ayakta kalması, onu sevenlerin desteğiyle mümkün.</p>
              <p>Ismarladığın bir papatya çayı, benim için küçük bir jestten çok daha fazlası. Harcadığım zamana, emeğe ve bu projenin devamına <strong>gerçek bir destek.</strong> İmkânın varsa desteğin çok, çok kıymetli.</p>
              <p className="support-thanks">Burada olman da güzel. İyi ki varsın. <span aria-hidden="true">🍵</span></p>
              <div className="support-socials"><a href="https://github.com/kessbrekker" target="_blank" rel="noopener noreferrer">GitHub ↗</a><a href="https://instagram.com/schumisaid" target="_blank" rel="noopener noreferrer">Instagram ↗</a><a href="https://www.linkedin.com/in/kessbrekker/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a></div>
              <a className="support-source" href="https://github.com/kessbrekker/voidthinks" target="_blank" rel="noopener noreferrer"><Code2 size={16}/><span>Open Source <span className="source-version">· v{process.env.NEXT_PUBLIC_APP_VERSION} · {process.env.NEXT_PUBLIC_APP_COMMIT}</span></span><span aria-hidden="true">↗</span></a>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}
