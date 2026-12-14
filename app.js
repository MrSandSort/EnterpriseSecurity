const statuses = ['Open', 'In progress', 'Resolved'];
const totals = ['open-count', 'active-count', 'resolved-count'].map((id) => document.getElementById(id));
const table = document.getElementById('requests');
const queueCount = document.getElementById('queue-count');
const queueError = document.getElementById('queue-error');
const emptyState = document.getElementById('empty-state');
const search = document.getElementById('search');
const statusFilter = document.getElementById('status-filter');
const dialog = document.getElementById('request-dialog');
const form = document.getElementById('request-form');
const formError = document.getElementById('form-error');
const submit = form.querySelector('[type="submit"]');
const newRequest = document.getElementById('new-request');
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
let requests = [];
let loaded = false;

async function api(path = '', method = 'GET', body) {
  const options = body ? {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  } : { method };
  const response = await fetch('/api/requests' + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new Error(data?.error ?? 'The service is temporarily unavailable.');
  }
  return data;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showError(node, message) {
  node.textContent = message;
  node.hidden = !message;
}

function updateQueueSummary() {
  for (const [index, status] of statuses.entries()) {
    totals[index].textContent = requests.filter((request) => request.status === status).length;
  }
}

function makeRow(request) {
  const details = element('details', '', 'request-details');
  const metadata = ['#' + request.id, request.category, dateFormat.format(new Date(request.created_at))];
  details.append(element('summary', request.title), element('p', request.description));
  const summaryCell = element('td');
  summaryCell.append(details, element('span', metadata.join(' · '), 'request-meta'));

  const priorityCell = element('td');
  priorityCell.append(element('span', request.priority, 'priority ' + request.priority.toLowerCase()));

  const statusCell = element('td');
  const select = element('select', '', 'status-select');
  select.setAttribute('aria-label', 'Status for ' + request.title);
  select.dataset.requestId = request.id;
  for (const status of statuses) {
    select.add(new Option(status, status, false, status === request.status));
  }
  select.addEventListener('change', async () => {
    select.disabled = true;
    showError(queueError, '');
    try {
      const updated = await api('/' + request.id, 'PATCH', { status: select.value });
      request.status = updated.status;
      if (statusFilter.value && statusFilter.value !== updated.status) {
        render();
        statusFilter.focus();
      } else {
        updateQueueSummary();
        select.disabled = false;
        select.focus();
      }
    } catch (error) {
      select.value = request.status;
      select.disabled = false;
      select.focus();
      showError(queueError, error.message);
    }
  });
  statusCell.append(select);

  const row = element('tr');
  row.append(summaryCell, element('td', request.location), priorityCell, statusCell);
  return row;
}

function render() {
  if (!loaded) return;
  const query = search.value.trim().toLowerCase();
  const filtered = requests.filter((request) => {
    const text = [request.title, request.location, request.category, request.description].join(' ').toLowerCase();
    return (!statusFilter.value || request.status === statusFilter.value) && text.includes(query);
  });
  updateQueueSummary();
  queueCount.textContent = filtered.length + (filtered.length === 1 ? ' request' : ' requests');
  table.replaceChildren(...filtered.map(makeRow));
  emptyState.hidden = filtered.length > 0;
}

search.addEventListener('input', render);
statusFilter.addEventListener('change', render);
function openReportForm() {
  showError(formError, '');
  newRequest.focus({ preventScroll: true });
  dialog.showModal();
}

newRequest.addEventListener('click', openReportForm);
document.getElementById('close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', (event) => {
  if (submit.disabled) event.preventDefault();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  showError(formError, '');
  submit.disabled = true;
  const close = document.getElementById('close-dialog');
  close.disabled = true;
  try {
    if (!loaded) {
      requests = await api();
      loaded = true;
      showError(queueError, '');
    }
    const created = await api('', 'POST', Object.fromEntries(new FormData(form)));
    requests.unshift(created);
    search.value = '';
    statusFilter.value = '';
    form.reset();
    dialog.close();
    render();
    table.querySelector('[data-request-id="' + created.id + '"]')?.focus();
  } catch (error) {
    showError(formError, error.message);
  } finally {
    submit.disabled = false;
    close.disabled = false;
  }
});

async function load() {
  try {
    const initialRequests = await api();
    if (!loaded) requests = initialRequests;
    loaded = true;
    render();
  } catch (error) {
    if (!loaded) {
      queueCount.textContent = 'Requests unavailable';
      showError(queueError, error.message);
    }
  }
}

const pageUrl = new URL(window.location.href);
if (pageUrl.searchParams.get('new') === '1') {
  pageUrl.searchParams.delete('new');
  window.history.replaceState(window.history.state, '', pageUrl);
  openReportForm();
}

load();
