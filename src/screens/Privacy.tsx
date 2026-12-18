import { useState } from 'react';
import page from '../../docs/privacy.html?raw';
import { Sheet } from '../ui/kit';

/** The policy's <main>, minus its title: one source for the app and the published web page. */
export const policyBody = page.slice(page.indexOf('<main>') + 6, page.indexOf('</main>')).replace(/<h1>[\s\S]*?<\/h1>/, '');

export function PrivacyLink({ className = 'link small' }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>Privacy policy</button>
      {open && (
        <Sheet title="Privacy policy" wide onClose={() => setOpen(false)}>
          <div className="policy" dangerouslySetInnerHTML={{ __html: policyBody }} />
        </Sheet>
      )}
    </>
  );
}
