import { useState } from 'react'
import ReportDialog from './ReportDialog.jsx'

function ReportButton({ targetType, targetId, targetLabel }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 py-2 text-sm font-semibold text-wanas-muted underline underline-offset-4 hover:text-[#8f433c] focus-visible:outline-2 focus-visible:outline-wanas-plum" type="button" onClick={() => setOpen(true)}>
        <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" viewBox="0 0 24 24"><path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0" /></svg>
        الإبلاغ عن {targetLabel}
      </button>
      {open && <ReportDialog targetType={targetType} targetId={targetId} targetLabel={targetLabel} onClose={() => setOpen(false)} />}
    </>
  )
}

export default ReportButton
