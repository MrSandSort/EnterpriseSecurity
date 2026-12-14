import { useEffect, useId, useRef, useState } from 'react';

export default function FormDialog({ title, submitLabel, onSubmit, onClose, children }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const titleId = useId();
  const dialog = useRef(null);

  useEffect(() => {
    dialog.current.showModal();
    dialog.current.querySelector('input, select, textarea')?.focus();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await onSubmit(values);
      dialog.current?.close();
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose}
      onCancel={(event) => { if (saving) event.preventDefault(); }}>
      <form onSubmit={submit}>
        <div className="dialog-heading">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="close" aria-label="Close" disabled={saving}
            onClick={() => dialog.current.close()}>×</button>
        </div>
        {children}
        {error && <p className="notice" role="alert">{error}</p>}
        <button className="button primary submit" type="submit" disabled={saving}>{submitLabel}</button>
      </form>
    </dialog>
  );
}
