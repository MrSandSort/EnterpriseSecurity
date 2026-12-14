import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { saveRecord, useResource } from './api.js';
import { categories } from './facilities.js';
import FormDialog from './FormDialog.jsx';

function Directory({ title, description, addLabel, onAdd, addDisabled, children }) {
  return (
    <main id="main" className="wrap directory">
      <section className="page-heading">
        <div><h1>{title}</h1><p>{description}</p></div>
        <button type="button" className="button primary" onClick={onAdd} disabled={addDisabled}>+ {addLabel}</button>
      </section>
      {children}
    </main>
  );
}

function ResourceFeedback({ resource, empty }) {
  if (resource.error) return <p className="notice" role="alert">{resource.error}</p>;
  if (resource.data === null) return <p className="resource-message" role="status">Loading…</p>;
  if (empty) return <p className="resource-message">{empty}</p>;
  return null;
}

function BuildingFields({ building }) {
  return (
    <>
      {!building && <label>Building code<input name="code" required maxLength={12} placeholder="e.g. ANNEX" /></label>}
      <label>Building name<input name="name" required maxLength={80} defaultValue={building?.name} /></label>
      <label>Campus area<input name="area" required maxLength={80} defaultValue={building?.area} placeholder="e.g. South campus" /></label>
    </>
  );
}

function EquipmentFields({ buildings, buildingId, item }) {
  return (
    <>
      {!item && (
        <>
          <label>Equipment tag<input name="tag" required maxLength={18} placeholder="e.g. LIB-LT-02" /></label>
          <label>Building<select name="buildingId" required defaultValue={buildingId}>
            <option value="">Select a building</option>
            {buildings?.map((building) => <option value={building.id} key={building.id}>{building.name}</option>)}
          </select></label>
        </>
      )}
      <label>Equipment name<input name="name" required maxLength={80} defaultValue={item?.name} /></label>
      <label>Room or location<input name="room" required maxLength={80} defaultValue={item?.room} /></label>
      <label>Category<select name="category" defaultValue={item?.category ?? 'General'}>
        {categories.map((name) => <option key={name}>{name}</option>)}
      </select></label>
    </>
  );
}

function EquipmentCards({ items, heading: Heading = 'h2' }) {
  return (
    <ul className="record-grid">
      {items.map((item) => (
        <li className="record-card" key={item.id}>
          <span className="record-code">{item.tag}</span>
          <Heading><Link to={'/equipment/' + item.id}>{item.name}</Link></Heading>
          <p>{item.building_name} · {item.room}</p>
          <p>{item.category}</p>
        </li>
      ))}
    </ul>
  );
}

export function Buildings() {
  const buildings = useResource('/buildings');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();
  const visible = buildings.data?.filter(({ name, code, area }) =>
    [name, code, area].some((field) => field.toLowerCase().includes(query.trim().toLowerCase())));
  return (
    <Directory title="Buildings" description="Find campus buildings and see the equipment and work requests at each site."
      addLabel="Add building" onAdd={() => setAdding(true)}>
      <div className="directory-filter">
        <label htmlFor="building-search">Search buildings</label>
        <input id="building-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, code, or campus area" />
      </div>
      <ResourceFeedback resource={buildings} empty={visible?.length === 0 && 'No buildings match your search.'} />
      {visible?.length > 0 && (
        <ul className="record-grid">
          {visible.map((building) => (
            <li className="record-card" key={building.id}>
              <span className="record-code">{building.code}</span>
              <h2><Link to={'/buildings/' + building.id}>{building.name}</Link></h2>
              <p>{building.area}</p>
            </li>
          ))}
        </ul>
      )}
      {adding && <FormDialog title="Add a building" submitLabel="Save building" onClose={() => setAdding(false)}
        onSubmit={async (values) => {
          const building = await saveRecord('/buildings', 'POST', values);
          navigate('/buildings/' + building.id);
        }}>
        <BuildingFields />
      </FormDialog>}
    </Directory>
  );
}

export function Equipment() {
  const [searchParams, setSearchParams] = useSearchParams();
  const buildingId = searchParams.get('buildingId') ?? '';
  const buildings = useResource('/buildings');
  const items = useResource('/equipment' + (buildingId ? '?buildingId=' + encodeURIComponent(buildingId) : ''));
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();
  const visible = items.data?.filter(({ name, tag, room, building_name }) =>
    [name, tag, room, building_name].some((field) => field.toLowerCase().includes(query.trim().toLowerCase())));
  return (
    <Directory title="Equipment" description="Browse campus equipment by building, asset tag, or room."
      addLabel="Add equipment" addDisabled={!buildings.data?.length} onAdd={() => setAdding(true)}>
      <div className="directory-filter">
        <label htmlFor="equipment-search">Search equipment</label>
        <input id="equipment-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, tag, or room" />
        <label htmlFor="equipment-building">Building</label>
        <select id="equipment-building" value={buildingId} onChange={(event) => {
          const value = event.target.value;
          setSearchParams(value ? { buildingId: value } : {}, { replace: true });
        }}>
          <option value="">All buildings</option>
          {buildings.data?.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}
        </select>
      </div>
      {buildings.error && <p className="notice" role="alert">{buildings.error}</p>}
      <ResourceFeedback resource={items} empty={visible?.length === 0 && 'No equipment matches your filters.'} />
      {visible?.length > 0 && <EquipmentCards items={visible} />}
      {adding && <FormDialog title="Add equipment" submitLabel="Save equipment" onClose={() => setAdding(false)}
        onSubmit={async (values) => {
          const item = await saveRecord('/equipment', 'POST', values);
          navigate('/equipment/' + item.id);
        }}>
        <EquipmentFields buildings={buildings.data} buildingId={buildingId} />
      </FormDialog>}
    </Directory>
  );
}

function MaintenanceHistory({ query }) {
  const history = useResource('/requests?' + query);
  return (
    <section className="record-section" aria-label="Maintenance history">
      <h2>Maintenance history</h2>
      <ResourceFeedback resource={history} empty={history.data?.length === 0 && 'No requests have been linked yet.'} />
      {history.data?.length > 0 && (
        <ul className="history-list">
          {history.data.map((item) => (
            <li key={item.id}>
              <div><Link to={'/requests?search=' + encodeURIComponent('#' + item.id)}>{item.title}</Link>
                <p>#{item.id} · {item.location}</p></div>
              <span className="priority">{item.status}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecordHeader({ title, subtitle, path, backLabel, onEdit, reportQuery }) {
  return (
    <section className="page-heading record-heading">
      <div>
        <Link className="text-link" to={path}>← {backLabel}</Link>
        <h1>{title}</h1>
        <div className="record-subtitle">{subtitle}</div>
      </div>
      <div className="hero-actions">
        <button className="button secondary" type="button" onClick={onEdit}>Edit details</button>
        <Link className="button primary" to={'/requests?new=1&' + reportQuery}>Report an issue</Link>
      </div>
    </section>
  );
}

export function BuildingDetails() {
  const { id } = useParams();
  const path = '/buildings/' + encodeURIComponent(id);
  const building = useResource(path);
  const equipment = useResource('/equipment?buildingId=' + encodeURIComponent(id));
  const [saved, setSaved] = useState(null);
  const [editing, setEditing] = useState(false);
  const record = saved?.id === Number(id) ? saved : building.data;
  return (
    <main id="main" className="wrap directory">
      {record ? (
        <>
          <RecordHeader title={record.name} subtitle={record.code + ' · ' + record.area}
            path="/buildings" backLabel="All buildings" onEdit={() => setEditing(true)} reportQuery={'buildingId=' + record.id} />
          <section className="record-section">
            <div className="record-section-header">
              <h2>Equipment at this building</h2>
              <Link className="text-link" to={'/equipment?buildingId=' + record.id}>Browse equipment</Link>
            </div>
            <ResourceFeedback resource={equipment} empty={equipment.data?.length === 0 && 'No equipment has been added here.'} />
            {equipment.data?.length > 0 && <EquipmentCards items={equipment.data} heading="h3" />}
          </section>
          <MaintenanceHistory query={'buildingId=' + record.id} />
          {editing && <FormDialog title="Edit building" submitLabel="Save changes" onClose={() => setEditing(false)}
            onSubmit={async (values) => setSaved(await saveRecord(path, 'PATCH', values))}>
            <BuildingFields building={record} />
          </FormDialog>}
        </>
      ) : <ResourceFeedback resource={building} />}
    </main>
  );
}

export function EquipmentDetails() {
  const { id } = useParams();
  const path = '/equipment/' + encodeURIComponent(id);
  const item = useResource(path);
  const [saved, setSaved] = useState(null);
  const [editing, setEditing] = useState(false);
  const record = saved?.id === Number(id) ? { ...item.data, ...saved } : item.data;
  return (
    <main id="main" className="wrap directory">
      {record ? (
        <>
          <RecordHeader title={record.name}
            subtitle={<><span>{record.tag} · </span><Link to={'/buildings/' + record.building_id}>{record.building_name}</Link><span> · {record.room} · {record.category}</span></>}
            path="/equipment" backLabel="All equipment" onEdit={() => setEditing(true)}
            reportQuery={'buildingId=' + record.building_id + '&equipmentId=' + record.id} />
          <MaintenanceHistory query={'equipmentId=' + record.id} />
          {editing && <FormDialog title="Edit equipment" submitLabel="Save changes" onClose={() => setEditing(false)}
            onSubmit={async (values) => setSaved(await saveRecord(path, 'PATCH', values))}>
            <EquipmentFields item={record} />
          </FormDialog>}
        </>
      ) : <ResourceFeedback resource={item} />}
    </main>
  );
}
