import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

const statuses = [
  { label: 'Open', color: 'open' },
  { label: 'In progress', color: 'active' },
  { label: 'Resolved', color: 'resolved' },
];
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

async function requestData(path = '', options) {
  const response = await fetch('/api/requests' + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new Error(data?.error ?? 'The service is temporarily unavailable.');
  }
  return data;
}

function writeRequest(path, method, body) {
  return requestData(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function RequestRow({ request, onStatusChange }) {
  const [saving, setSaving] = useState(false);

  async function changeStatus(event) {
    const status = event.target.value;
    setSaving(true);
    try {
      await onStatusChange(request, status);
    } finally {
      setSaving(false);
    }
  }

  return (
    <tr>
      <td>
        <details className="request-details">
          <summary>{request.title}</summary>
          <p>{request.description}</p>
        </details>
        <span className="request-meta">
          #{request.id} · {request.category} · {dateFormat.format(new Date(request.created_at))}
        </span>
      </td>
      <td>{request.location}</td>
      <td><span className={'priority ' + request.priority.toLowerCase()}>{request.priority}</span></td>
      <td>
        <select className="status-select" aria-label={'Status for ' + request.title}
          data-request-id={request.id} value={request.status} onChange={changeStatus} disabled={saving}>
          {statuses.map(({ label }) => <option key={label}>{label}</option>)}
        </select>
      </td>
    </tr>
  );
}

function ReportDialog({ dialogRef, onCreate }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setError('');
    setSaving(true);
    try {
      await onCreate(Object.fromEntries(new FormData(form)));
      form.reset();
      dialogRef.current?.close();
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby="dialog-title" onClose={() => setError('')}
      onCancel={(event) => { if (saving) event.preventDefault(); }}>
      <form onSubmit={submit}>
        <div className="dialog-heading">
          <h2 id="dialog-title">Report a maintenance issue</h2>
          <button type="button" className="close" aria-label="Close" disabled={saving}
            onClick={() => dialogRef.current.close()}>×</button>
        </div>
        <label>Issue title<input name="title" required maxLength={100} placeholder="e.g. Water leaking under sink" /></label>
        <label>Location<input name="location" required maxLength={80} placeholder="e.g. West Building, break room" /></label>
        <div className="field-row">
          <label>Category<select name="category"><option>General</option><option>Electrical</option><option>Plumbing</option><option>Heating &amp; cooling</option></select></label>
          <label>Priority<select name="priority"><option>Normal</option><option>High</option><option>Urgent</option></select></label>
        </div>
        <label>Description<textarea name="description" required maxLength={1000} rows={4}
          placeholder="What happened and what should the team check?" /></label>
        {error && <p className="notice" role="alert">{error}</p>}
        <button className="button primary submit" type="submit" disabled={saving}>Submit request</button>
      </form>
    </dialog>
  );
}

export default function Requests() {
  const [requests, setRequests] = useState(null);
  const [queueError, setQueueError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [focusId, setFocusId] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const dialog = useRef(null);
  const newButton = useRef(null);
  const filter = useRef(null);
  const table = useRef(null);

  const openForm = useCallback(() => {
    if (dialog.current.open) return;
    newButton.current.focus({ preventScroll: true });
    dialog.current.showModal();
    dialog.current.querySelector('input').focus();
  }, []);

  useEffect(() => {
    if (searchParams.get('new') !== '1') return;
    const next = new URLSearchParams(searchParams);
    next.delete('new');
    setSearchParams(next, { replace: true });
    openForm();
  }, [searchParams, setSearchParams, openForm]);

  useEffect(() => {
    const controller = new AbortController();
    requestData('', { signal: controller.signal }).then((items) => {
      setRequests((current) => current ?? items);
    }).catch((error) => {
      if (!controller.signal.aborted) setQueueError(error.message);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (focusId !== null) table.current.querySelector('[data-request-id="' + focusId + '"]')?.focus();
  }, [focusId]);

  async function createRequest(fields) {
    if (requests === null) {
      const items = await requestData();
      setRequests((current) => current ?? items);
    }
    const created = await writeRequest('', 'POST', fields);
    setRequests((current) => [created, ...current]);
    setQueueError('');
    setSearch('');
    setStatusFilter('');
    setFocusId(created.id);
  }

  async function updateStatus(request, status) {
    setQueueError('');
    try {
      const updated = await writeRequest('/' + request.id, 'PATCH', { status });
      setRequests((current) => current.map((item) => item.id === updated.id ? updated : item));
      const activeFilter = filter.current?.value;
      if (activeFilter && activeFilter !== updated.status) filter.current.focus();
    } catch (error) {
      setQueueError(error.message);
    }
  }

  const query = search.trim().toLowerCase();
  const visible = requests?.filter((request) => {
    const text = [request.title, request.location, request.category, request.description].join(' ').toLowerCase();
    return (!statusFilter || request.status === statusFilter) && text.includes(query);
  });
  const queueSummary = visible
    ? visible.length + (visible.length === 1 ? ' request' : ' requests')
    : queueError ? 'Requests unavailable' : 'Loading requests…';

  return (
    <>
      <main id="main" className="wrap">
        <section className="page-heading" aria-labelledby="page-title">
          <div>
            <h1 id="page-title">Maintenance requests</h1>
            <p>Search the shared queue and open a request to see its details.</p>
          </div>
          <button className="button primary" ref={newButton} type="button" onClick={openForm}>
            <span aria-hidden="true">+</span> New request
          </button>
        </section>

        <dl className="summary" aria-label="Request totals">
          {statuses.map(({ label, color }) => (
            <div className="metric" key={label}>
              <dt><span className={'dot ' + color} aria-hidden="true" />{label}</dt>
              <dd>{requests?.filter((request) => request.status === label).length ?? '—'}</dd>
            </div>
          ))}
        </dl>

        <section className="queue" aria-labelledby="queue-title">
          <div className="queue-header">
            <div>
              <h2 id="queue-title">Request queue</h2>
              <p role="status">{queueSummary}</p>
            </div>
            <div className="filters">
              <label className="sr-only" htmlFor="search">Search requests</label>
              <input id="search" type="search" placeholder="Search requests" value={search}
                onChange={(event) => setSearch(event.target.value)} />
              <label className="sr-only" htmlFor="status-filter">Filter by status</label>
              <select id="status-filter" ref={filter} value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="">All statuses</option>
                {statuses.map(({ label }) => <option key={label}>{label}</option>)}
              </select>
            </div>
          </div>
          {queueError && <p className="notice" role="alert">{queueError}</p>}
          <div className="table-wrap">
            <table ref={table}>
              <thead>
                <tr><th scope="col">Request</th><th scope="col">Location</th><th scope="col">Priority</th><th scope="col">Status</th></tr>
              </thead>
              <tbody>
                {visible?.map((request) => <RequestRow key={request.id} request={request} onStatusChange={updateStatus} />)}
              </tbody>
            </table>
          </div>
          {visible?.length === 0 && <p className="empty">No requests match your filters.</p>}
        </section>
      </main>
      <ReportDialog dialogRef={dialog} onCreate={createRequest} />
    </>
  );
}
