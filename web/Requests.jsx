import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, saveRecord, useResource } from './api.js';
import { categories } from './facilities.js';
import FormDialog from './FormDialog.jsx';

const statuses = [
  { label: 'Open', color: 'open' },
  { label: 'In progress', color: 'active' },
  { label: 'Resolved', color: 'resolved' },
];
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

function RequestRow({ request, building, equipment, onStatusChange }) {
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
      <td>
        {request.location}
        {request.building_id && <Link className="request-meta" to={'/buildings/' + request.building_id}>
          {building?.name ?? 'View building'}
        </Link>}
        {request.equipment_id && <Link className="request-meta" to={'/equipment/' + request.equipment_id}>
          {equipment?.name ?? 'View equipment'}
        </Link>}
      </td>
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

function ReportDialog({ preset, buildings, equipment, onCreate, onClose }) {
  const [buildingId, setBuildingId] = useState(preset.buildingId ?? '');
  const [equipmentId, setEquipmentId] = useState(preset.equipmentId ?? '');
  const [location, setLocation] = useState(null);
  const [category, setCategory] = useState(null);
  const choices = equipment.data?.filter((item) => String(item.building_id) === buildingId);
  const selected = choices?.find((item) => String(item.id) === equipmentId);

  return (
    <FormDialog title="Report a maintenance issue" submitLabel="Submit request" onClose={onClose}
      onSubmit={(values) => onCreate({ ...values, buildingId, equipmentId })}>
      <label>Issue title<input name="title" required maxLength={100} placeholder="e.g. Water leaking under sink" /></label>
      <div className="field-row">
        <label>Building<select value={buildingId} onChange={(event) => {
          setBuildingId(event.target.value);
          setEquipmentId('');
        }}>
          <option value="">Unassigned</option>
          {buildings.data?.map((building) => <option value={building.id} key={building.id}>{building.name}</option>)}
        </select></label>
        <label>Equipment<select value={equipmentId} disabled={!buildingId || !equipment.data}
          onChange={(event) => setEquipmentId(event.target.value)}>
          <option value="">No equipment</option>
          {choices?.map((item) => <option value={item.id} key={item.id}>{item.name} ({item.tag})</option>)}
        </select></label>
      </div>
      {(buildings.error || equipment.error) && <p className="notice" role="alert">Facilities records are temporarily unavailable.</p>}
      <label>Location<input name="location" required maxLength={80} placeholder="e.g. Level 2, reading room"
        value={location ?? selected?.room ?? ''} onChange={(event) => setLocation(event.target.value)} /></label>
      <div className="field-row">
        <label>Category<select name="category" value={category ?? selected?.category ?? 'General'}
          onChange={(event) => setCategory(event.target.value)}>
          {categories.map((name) => <option key={name}>{name}</option>)}
        </select></label>
        <label>Priority<select name="priority"><option>Normal</option><option>High</option><option>Urgent</option></select></label>
      </div>
      <label>Description<textarea name="description" required maxLength={1000} rows={4}
        placeholder="What happened and what should the team check?" /></label>
    </FormDialog>
  );
}

export default function Requests() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchFromUrl = searchParams.get('search') ?? '';
  const [requests, setRequests] = useState(null);
  const [queueError, setQueueError] = useState('');
  const [search, setSearch] = useState(searchFromUrl);
  const [statusFilter, setStatusFilter] = useState('');
  const [focusId, setFocusId] = useState(null);
  const [report, setReport] = useState(null);
  const buildings = useResource('/buildings');
  const equipment = useResource('/equipment');
  const filter = useRef(null);
  const table = useRef(null);

  useEffect(() => setSearch(searchFromUrl), [searchFromUrl]);

  useEffect(() => {
    if (searchParams.get('new') !== '1') return;
    setReport({ buildingId: searchParams.get('buildingId'), equipmentId: searchParams.get('equipmentId') });
    const next = new URLSearchParams(searchParams);
    next.delete('new');
    next.delete('buildingId');
    next.delete('equipmentId');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const controller = new AbortController();
    api('/requests', { signal: controller.signal }).then((items) => {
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
      const items = await api('/requests');
      setRequests((current) => current ?? items);
    }
    const created = await saveRecord('/requests', 'POST', fields);
    setRequests((current) => [created, ...current]);
    setQueueError('');
    setSearch('');
    if (searchParams.has('search')) {
      const next = new URLSearchParams(searchParams);
      next.delete('search');
      setSearchParams(next, { replace: true });
    }
    setStatusFilter('');
    setFocusId(created.id);
  }

  async function updateStatus(request, status) {
    setQueueError('');
    try {
      const updated = await saveRecord('/requests/' + request.id, 'PATCH', { status });
      setRequests((current) => current.map((item) => item.id === updated.id ? updated : item));
      const activeFilter = filter.current?.value;
      if (activeFilter && activeFilter !== updated.status) filter.current.focus();
    } catch (error) {
      setQueueError(error.message);
    }
  }

  const query = search.trim().toLowerCase();
  const visibleId = /^#(\d+)$/.exec(query)?.[1];
  const buildingsById = new Map(buildings.data?.map((building) => [building.id, building]));
  const equipmentById = new Map(equipment.data?.map((item) => [item.id, item]));
  const visible = requests?.filter((request) => {
    if (statusFilter && request.status !== statusFilter) return false;
    if (visibleId) return request.id === Number(visibleId);
    const building = buildingsById.get(request.building_id);
    const item = equipmentById.get(request.equipment_id);
    const text = [request.title, request.location, request.category, request.description,
      building?.name, item?.name, item?.tag].join(' ').toLowerCase();
    return text.includes(query);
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
          <button className="button primary" type="button" onClick={() => setReport({})}>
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
                {visible?.map((request) => <RequestRow key={request.id} request={request}
                  building={buildingsById.get(request.building_id)} equipment={equipmentById.get(request.equipment_id)}
                  onStatusChange={updateStatus} />)}
              </tbody>
            </table>
          </div>
          {visible?.length === 0 && <p className="empty">No requests match your filters.</p>}
        </section>
      </main>
      {report && <ReportDialog preset={report} buildings={buildings} equipment={equipment}
        onCreate={createRequest} onClose={() => setReport(null)} />}
    </>
  );
}
