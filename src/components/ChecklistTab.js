import { useState, useEffect } from 'react';
import axios from 'axios';

const API = process.env.REACT_APP_API_URL || '/api';

const PHASES = [
  { value: 'preTrip',    label: 'Pre-trip' },
  { value: 'duringTrip', label: 'During trip' },
  { value: 'postTrip',   label: 'Post-trip' },
];

const emptyForm = {
  title: '',
  notes: '',
  phase: 'preTrip',
  dueDateType: 'relative',
  absoluteDueDate: '',
  relativeDueDays: '',
  status: 'todo'
};

function StatusIcon({ status, onClick }) {
  const done = status === 'complete';
  return (
    <svg onClick={onClick} width="26" height="26" viewBox="0 0 26 26" style={{ cursor: 'pointer', flexShrink: 0 }}>
      <rect x="2" y="2" width="22" height="22" rx="5" fill={done ? '#1B2A4A' : 'none'} stroke={done ? '#1B2A4A' : '#999'} strokeWidth="2"/>
      {done && <path d="M7 13l4 4L19 8" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>}
    </svg>
  );
}

function ChecklistTab({ tripId, tripStartDate, tripEndDate, tripName }) {
  const [printNote, setPrintNote] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [activePhase, setActivePhase] = useState('all');
  const [activeStatus, setActiveStatus] = useState('notDone');
  const [form, setForm] = useState(emptyForm);

  useEffect(() => { fetchTasks(); }, [tripId]);

  const fetchTasks = async () => {
    try {
      const res = await axios.get(`${API}/trips/${tripId}/tasks`);
      setTasks(sortTasks(res.data));
    } catch (err) {
      console.error('Error fetching tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  const sortTasks = (taskList) => {
    const toDate = (t) => {
      if (t.dueDateType === 'absolute' && t.absoluteDueDate) return t.absoluteDueDate;
      if (t.dueDateType === 'relative' && t.relativeDueDays !== '' && t.relativeDueDays != null) {
        const anchor = t.phase === 'postTrip' ? tripEndDate : tripStartDate;
        if (!anchor) return null;
        const d = new Date(anchor + 'T12:00:00');
        d.setDate(d.getDate() + Number(t.relativeDueDays));
        const pad = (n) => String(n).padStart(2, '0');
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      }
      return null;
    };
    return [...taskList].sort((a, b) => {
      const phaseOrder = { preTrip: 0, duringTrip: 1, postTrip: 2 };
      if (phaseOrder[a.phase] !== phaseOrder[b.phase]) return phaseOrder[a.phase] - phaseOrder[b.phase];
      const da = toDate(a);
      const db = toDate(b);
      if (da && db) return da < db ? -1 : da > db ? 1 : 0;
      if (da) return -1;
      if (db) return 1;
      return 0;
    });
  };

  const printChecklist = () => {
    const open = tasks.filter(t => t.status !== 'complete');
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const fmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const dueText = (t) => {
      if (t.dueDateType === 'absolute' && t.absoluteDueDate) return fmt(t.absoluteDueDate);
      if (t.dueDateType === 'relative' && t.relativeDueDays !== '' && t.relativeDueDays != null) {
        const n = Number(t.relativeDueDays);
        const anchor = t.phase === 'postTrip' ? tripEndDate : tripStartDate;
        let when = n < 0 ? Math.abs(n) + ' days before departure' : n + ' days after ' + (t.phase === 'postTrip' ? 'return' : 'departure');
        if (anchor) {
          const d = new Date(anchor + 'T12:00:00');
          d.setDate(d.getDate() + n);
          const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
          when = fmt(iso) + ' (' + when + ')';
        }
        return when;
      }
      return '';
    };
    const css = 'body{font-family:-apple-system,BlinkMacSystemFont,sans-serif;color:#1a1a1a;max-width:700px;margin:0 auto;padding:32px 40px}' +
      '.trip-name{font-size:28px;font-weight:900;color:#1B2A4A;letter-spacing:-0.5px}' +
      '.trip-dates{font-size:14px;color:#888;margin-top:4px}' +
      '.header-line{height:3px;background:linear-gradient(to right,#1B2A4A,#C9A84C);border-radius:2px;margin:12px 0 24px}' +
      '.phase{margin-bottom:24px;page-break-inside:avoid}' +
      '.phase-label{display:inline-block;background:#1B2A4A;color:white;padding:5px 14px;border-radius:20px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '.task{display:flex;gap:12px;padding:8px 0;border-bottom:1px solid #eee}' +
      '.box{width:16px;height:16px;border:2px solid #999;border-radius:3px;flex-shrink:0;margin-top:2px}' +
      '.task-title{font-size:14px;font-weight:600}' +
      '.due{font-size:12px;color:#666;margin-top:2px}' +
      '.notes{font-size:12px;color:#888;margin-top:4px}' +
      '.no-print{margin-bottom:24px}@media print{.no-print{display:none}}' +
      '.print-btn{background:#1B2A4A;color:white;border:none;padding:10px 24px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;margin-bottom:24px}';
    const range = tripStartDate && tripEndDate ? fmt(tripStartDate) + ' &mdash; ' + fmt(tripEndDate) : '';
    const phaseLabels = { preTrip: 'Before the trip', duringTrip: 'During the trip', postTrip: 'After the trip' };
    const body = ['preTrip', 'duringTrip', 'postTrip'].map(ph => {
      const items = open.filter(t => t.phase === ph);
      if (items.length === 0) return '';
      return '<div class="phase"><div class="phase-label">' + phaseLabels[ph] + '</div>' +
        items.map(t => '<div class="task"><div class="box"></div><div><div class="task-title">' + esc(t.title) + '</div>' +
          (dueText(t) ? '<div class="due">' + esc(dueText(t)) + '</div>' : '') +
          (t.notes ? '<div class="notes">' + esc(t.notes) + '</div>' : '') +
          '</div></div>').join('') + '</div>';
    }).join('') || '<p>Nothing left to do.</p>';
    const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(tripName) + ' Checklist</title><style>' + css + '</style></head><body>' +
      '<div class="trip-name">' + esc(tripName) + '</div>' +
      (range ? '<div class="trip-dates">' + range + '</div>' : '') +
      '<div class="header-line"></div>' + '<div class="no-print"><button class="print-btn" onclick="setTimeout(() => window.print(), 250)">🖨 Print checklist</button></div>' + body + '</body></html>';
    const win = window.open('', '_blank');
    if (!win) { alert('Allow pop-ups for this site to print the checklist.'); return; }
    win.document.write(html);
    win.document.close();
    setPrintNote(true);
    setTimeout(() => setPrintNote(false), 3000);
  };

  const openForm = (task = null) => {
    if (task) {
      setEditingTask(task);
      setForm({
        title: task.title,
        notes: task.notes || '',
        phase: task.phase,
        dueDateType: task.dueDateType,
        absoluteDueDate: task.absoluteDueDate || '',
        relativeDueDays: task.relativeDueDays || '',
        status: task.status
      });
    } else {
      setEditingTask(null);
      setForm(emptyForm);
    }
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.title) return alert('Please enter a task title');
    try {
      if (editingTask) {
        const res = await axios.put(`${API}/trips/${tripId}/tasks/${editingTask._id}`, form);
        setTasks(sortTasks(tasks.map(t => t._id === editingTask._id ? res.data : t)));
      } else {
        const res = await axios.post(`${API}/trips/${tripId}/tasks`, form);
        setTasks(sortTasks([...tasks, res.data]));
      }
      setShowForm(false);
      setEditingTask(null);
    } catch (err) {
      console.error('Error saving task:', err);
      alert('Error saving task.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await axios.delete(`${API}/trips/${tripId}/tasks/${id}`);
      setTasks(tasks.filter(t => t._id !== id));
    } catch (err) {
      console.error('Error deleting task:', err);
    }
  };

  const cycleStatus = async (task) => {
    const next = task.status === 'complete' ? 'todo' : 'complete';
    const completedDate = next === 'complete' ? new Date().toISOString().split('T')[0] : '';
    try {
      const res = await axios.put(`${API}/trips/${tripId}/tasks/${task._id}`, { ...task, status: next, completedDate });
      setTasks(sortTasks(tasks.map(t => t._id === task._id ? res.data : t)));
    } catch (err) {
      console.error('Error updating task:', err);
    }
  };

  const getDueLabel = (task) => {
    if (task.dueDateType === 'absolute' && task.absoluteDueDate) {
      const due = new Date(task.absoluteDueDate + 'T12:00:00');
      const today = new Date();
      const diffDays = Math.ceil((due - today) / 86400000);
      if (diffDays < 0) return { text: `Overdue by ${Math.abs(diffDays)} day${Math.abs(diffDays) !== 1 ? 's' : ''}`, color: '#cc4444' };
      if (diffDays === 0) return { text: 'Due today', color: '#BA7517' };
      if (diffDays <= 2) return { text: `Due in ${diffDays} day${diffDays !== 1 ? 's' : ''}`, color: '#BA7517' };
      return { text: `Due ${due.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`, color: '#888' };
    }
    if (task.dueDateType === 'relative' && task.relativeDueDays && tripStartDate) {
      const start = new Date((task.phase === 'postTrip' ? tripEndDate : tripStartDate) + 'T12:00:00');
      const due = new Date(start.getTime() + task.relativeDueDays * 86400000);
      const today = new Date();
      const diffDays = Math.ceil((due - today) / 86400000);
      const label = task.relativeDueDays < 0
        ? `${Math.abs(task.relativeDueDays)} days before departure`
        : `${task.relativeDueDays} days after ${task.phase === 'postTrip' ? 'return' : 'departure'}`;
      if (diffDays < 0 && task.status !== 'complete') return { text: `Overdue · ${label}`, color: '#cc4444' };
      return { text: label, color: '#888' };
    }
    return null;
  };

  // Filter tasks
  const filtered = tasks.filter(t => {
    if (activePhase !== 'all' && t.phase !== activePhase) return false;
    if (activeStatus === 'notDone' && t.status === 'complete') return false;
    if (activeStatus === 'done' && t.status !== 'complete') return false;
    return true;
  });

  // Group by phase
  const grouped = filtered.reduce((acc, t) => {
    if (!acc[t.phase]) acc[t.phase] = [];
    acc[t.phase].push(t);
    return acc;
  }, {});

  const complete = tasks.filter(t => t.status === 'complete').length;
  const total = tasks.length;
  const pct = total > 0 ? Math.round(complete / total * 100) : 0;

  const phaseLabel = (p) => ({ preTrip: 'Pre-trip', duringTrip: 'During trip', postTrip: 'Post-trip' }[p] || p);

  const taskForm = (
        <div style={{ background: '#f5f5f5', padding: '1.5rem', borderRadius: '12px', marginBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem', fontSize: '16px', fontWeight: '600' }}>{editingTask ? 'Edit Task' : 'New Task'}</h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Task *</label>
              <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder="What needs to be done?"
                style={{ width: '100%', padding: '8px 10px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc' }} />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Phase</label>
              <select value={form.phase} onChange={e => setForm({ ...form, phase: e.target.value })}
                style={{ width: '100%', padding: '8px 10px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc' }}>
                {PHASES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Due date type</label>
              <select value={form.dueDateType} onChange={e => setForm({ ...form, dueDateType: e.target.value })}
                style={{ width: '100%', padding: '8px 10px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc' }}>
                <option value="relative">Relative to departure</option>
                <option value="absolute">Specific date</option>
              </select>
            </div>

            {form.dueDateType === 'absolute' ? (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Due date</label>
                <input type="date" value={form.absoluteDueDate} onChange={e => setForm({ ...form, absoluteDueDate: e.target.value })}
                  style={{ width: '100%', padding: '8px 10px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc' }} />
              </div>
            ) : (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>
                  {form.phase === 'preTrip' ? 'Days before departure' : form.phase === 'postTrip' ? 'Days after return' : 'Days after departure'}
                </label>
                <input type="number" min="0" value={Math.abs(form.relativeDueDays || 0) || ''} 
                  onChange={e => {
                    const val = parseInt(e.target.value) || '';
                    const signed = val === '' ? '' : form.phase === 'preTrip' ? -Math.abs(val) : Math.abs(val);
                    setForm({ ...form, relativeDueDays: signed });
                  }}
                  placeholder="e.g. 14"
                  style={{ width: '100%', padding: '8px 10px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc' }} />
                <div style={{ fontSize: '11px', color: '#888', marginTop: '3px' }}>
                  {form.phase === 'preTrip' ? 'How many days before departure' : form.phase === 'postTrip' ? 'How many days after you return' : 'Which day of the trip'}
                </div>
              </div>
            )}

            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '500', marginBottom: '4px' }}>Notes</label>
              <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                placeholder="Reference info, confirmation numbers, links..."
                style={{ width: '100%', padding: '8px 10px', fontSize: '14px', borderRadius: '6px', border: '1px solid #ccc' }} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={handleSave}
              style={{ padding: '8px 20px', background: '#1B2A4A', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '14px', fontWeight: '500' }}>
              {editingTask ? 'Save changes' : 'Add task'}
            </button>
            <button onClick={() => { setShowForm(false); setEditingTask(null); }}
              style={{ padding: '8px 20px', background: 'transparent', border: '1px solid #ccc', borderRadius: '6px', cursor: 'pointer', fontSize: '14px' }}>
              Cancel
            </button>
          </div>
        </div>
  );

  return (
    <div>
      {/* Progress bar */}
      {total > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#888', marginBottom: '6px' }}>
            <span>{complete} of {total} complete</span>
            <span>{pct}%</span>
          </div>
          <div style={{ height: '6px', background: '#e0e0e0', borderRadius: '3px' }}>
            <div style={{ height: '6px', borderRadius: '3px', background: '#1B2A4A', width: `${pct}%`, transition: 'width 0.3s' }} />
          </div>
          <div style={{ display: 'flex', gap: '14px', marginTop: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', color: '#888' }}>✓ {complete} done</span>
            <span style={{ fontSize: '12px', color: '#888' }}>○ {tasks.filter(t => t.status !== 'complete').length} not done</span>
            <button onClick={printChecklist} style={{ fontSize: '12px', padding: '4px 12px', borderRadius: '20px', border: printNote ? '1px solid #1A7A5C' : '1px solid #1B2A4A', background: printNote ? '#1A7A5C' : 'transparent', color: printNote ? 'white' : '#1B2A4A', cursor: 'pointer' }}>{printNote ? '✓ Check your browser tabs' : '🖨 Print "Not Done" Tasks'}</button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '1rem' }}>
        {['notDone', 'done', 'all'].map(f => (
          <button key={f} onClick={() => setActiveStatus(f)}
            style={{ padding: '4px 12px', fontSize: '12px', borderRadius: '20px', border: '1px solid #ccc', background: activeStatus === f ? '#1a1a18' : 'transparent', color: activeStatus === f ? 'white' : '#666', cursor: 'pointer' }}>
            {f === 'all' ? 'All' : f === 'notDone' ? 'Not done' : 'Done'}
          </button>
        ))}
        <div style={{ borderLeft: '1px solid #ddd', margin: '0 4px' }} />
        {['all', 'preTrip', 'duringTrip', 'postTrip'].map(p => (
          <button key={p} onClick={() => setActivePhase(p)}
            style={{ padding: '4px 12px', fontSize: '12px', borderRadius: '20px', border: '1px solid #ccc', background: activePhase === p ? '#1B2A4A' : 'transparent', color: activePhase === p ? 'white' : '#666', cursor: 'pointer' }}>
            {p === 'all' ? 'All phases' : phaseLabel(p)}
          </button>
        ))}
      </div>

      {/* Add task button */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <button onClick={() => openForm()}
          style={{ padding: '8px 16px', background: '#1B2A4A', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: '500' }}>
          + Add Task
        </button>
      </div>

      {showForm && !editingTask && taskForm}

      {/* Tasks list */}
      {loading ? (
        <p style={{ color: '#888' }}>Loading checklist...</p>
      ) : filtered.length === 0 ? (
        <p style={{ color: '#888', fontSize: '13px' }}>{tasks.length === 0 ? 'No tasks yet. Add your first task!' : 'No tasks match this filter.'}</p>
      ) : (
        <div>
          {(activePhase === 'all' ? ['preTrip', 'duringTrip', 'postTrip'] : [activePhase]).map(phase => {
            const phaseTasks = grouped[phase];
            if (!phaseTasks || phaseTasks.length === 0) return null;
            return (
              <div key={phase} style={{ marginBottom: '1.5rem' }}>
                <div style={{ fontSize: '13px', fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                  {phaseLabel(phase)}
                </div>
                <div style={{ background: 'white', border: '1px solid #e0e0e0', borderRadius: '12px', padding: '0 1rem' }}>
                  {phaseTasks.map((task, idx) => {
                    const dueInfo = getDueLabel(task);
                    if (showForm && editingTask && editingTask._id === task._id) return <div key={task._id}>{taskForm}</div>;
                    return (
                      <div key={task._id} style={{
                        display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '12px 0',
                        borderBottom: idx < phaseTasks.length - 1 ? '1px solid #f0f0f0' : 'none'
                      }}>
                        <StatusIcon status={task.status} onClick={() => cycleStatus(task)} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                            <div style={{ fontSize: '14px', fontWeight: '500', color: task.status === 'complete' ? '#aaa' : '#1a1a18', textDecoration: task.status === 'complete' ? 'line-through' : 'none' }}>
                              {task.title}
                            </div>
                            <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                              <button onClick={() => openForm(task)}
                                style={{ fontSize: '11px', padding: '2px 8px', border: '1px solid #ccc', borderRadius: '6px', background: 'transparent', color: '#555', cursor: 'pointer' }}>Edit</button>
                              <button onClick={() => handleDelete(task._id)}
                                style={{ fontSize: '11px', padding: '2px 8px', border: '1px solid #ffcccc', borderRadius: '6px', background: 'transparent', color: '#cc4444', cursor: 'pointer' }}>Delete</button>
                            </div>
                          </div>
                          {dueInfo && task.status !== 'complete' && (
                            <div style={{ fontSize: '11px', color: dueInfo.color, marginTop: '2px', fontWeight: dueInfo.color === '#cc4444' ? '600' : '400' }}>
                              {dueInfo.text}
                            </div>
                          )}
                          {task.notes && (
                            <div style={{ fontSize: '12px', color: '#888', marginTop: '4px', padding: '4px 8px', background: '#f8f8f5', borderLeft: '2px solid #ddd' }}>
                              {task.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ChecklistTab;
