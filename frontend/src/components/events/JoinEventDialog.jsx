import { useEffect, useRef } from 'react'

function JoinEventDialog({ eventTitle, loading, error, onCancel, onConfirm }) {
  const dialog = useRef(null)

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog ref={dialog} className="fixed inset-0 m-auto w-[min(90vw,28rem)] rounded-3xl border border-wanas-line bg-white p-6 text-wanas-plum shadow-2xl backdrop:bg-[#241a28]/55" aria-labelledby="join-event-title" aria-describedby="join-event-description" onCancel={(event) => { event.preventDefault(); if (!loading) onCancel() }}>
      <h2 id="join-event-title" className="text-xl font-bold">تأكيد الانضمام للفعالية</h2>
      <p id="join-event-description" className="mt-3 leading-7 text-wanas-muted">أنت على وشك الانضمام إلى فعالية «{eventTitle}». هل تريد تأكيد انضمامك؟</p>
      {error && <p className="mt-3 rounded-xl bg-[#fff4f1] p-3 text-[#8f433c]" role="alert">{error}</p>}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
        <button className="rounded-xl border border-wanas-line px-5 py-3 font-bold disabled:opacity-60" type="button" disabled={loading} onClick={onCancel} autoFocus>إلغاء</button>
        <button className="rounded-xl bg-wanas-plum px-5 py-3 font-bold text-white hover:bg-wanas-plum-deep disabled:opacity-60" type="button" disabled={loading} onClick={onConfirm}>{loading ? 'جارٍ الانضمام…' : 'تأكيد الانضمام'}</button>
      </div>
    </dialog>
  )
}

export default JoinEventDialog
