import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { getUser } from '../utils/auth';
import ExpensesTab from '../components/ExpensesTab';
import CountrySelector from '../components/CountrySelector';
import ItineraryTab from '../components/ItineraryTab';
import ChecklistTab from '../components/ChecklistTab';
import DailySpendTab from '../components/DailySpendTab';
import JournalTab from '../components/JournalTab';
import PointsTab from '../components/PointsTab';
import DashboardTab from '../components/DashboardTab';
import ToolsTab from '../components/ToolsTab';

const API = process.env.REACT_APP_API_URL || '/api';

function TripDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const getTabFromHash = () => {
    const hash = location.hash.replace('#', '');
    const valid = ['dashboard', 'expenses', 'itinerary', 'daily-spend', 'checklist', 'journal', 'points'];
    return valid.includes(hash) ? hash : 'dashboard';
  };

  const [activeTab, setActiveTab] = useState(getTabFromHash);
  const [expenses, setExpenses] = useState([]);
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingTrip, setEditingTrip] = useState(false);
  const [tripForm, setTripForm] = useState({});
  const [showShare, setShowShare] = useState(false);
  const [shareEmail, setShareEmail] = useState('');

  const formatDate = (d) => {
    if (!d) return '';
    return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const countdown = () => {
    if (!trip.startDate || trip.status !== 'planning') return null;
    const depart = new Date(trip.startDate + 'T12:00:00');
    const diff = depart - new Date();
    if (diff <= 0) return null;
    const days = Math.floor(diff / 86400000);
    if (days === 0) return { text: 'Departing today!' };
    if (days === 1) return { text: 'Departing tomorrow' };
    return { text: `${days} days to departure` };
  };

  // Tab bar drag-to-scroll
  useEffect(() => {
    const init = () => {
      const el = document.getElementById('tab-scroll-container');
      if (!el) return;
      let isDown = false, startX, scrollLeft;
      const onMouseDown = (e) => { isDown = true; el.style.cursor = 'grabbing'; startX = e.pageX - el.offsetLeft; scrollLeft = el.scrollLeft; };
      const onMouseUp = () => { isDown = false; el.style.cursor = 'grab'; };
      const onMouseLeave = () => { isDown = false; el.style.cursor = 'grab'; };
      const onMouseMove = (e) => { if (!isDown) return; e.preventDefault(); const x = e.pageX - el.offsetLeft; const walk = (x - startX) * 1.5; el.scrollLeft = scrollLeft - walk; };
      el.style.cursor = 'grab';
      el.addEventListener('mousedown', onMouseDown);
      el.addEventListener('mouseup', onMouseUp);
      el.addEventListener('mouseleave', onMouseLeave);
      el.addEventListener('mousemove', onMouseMove);
      return () => {
        el.removeEventListener('mousedown', onMouseDown);
        el.removeEventListener('mouseup', onMouseUp);
        el.removeEventListener('mouseleave', onMouseLeave);
        el.removeEventListener('mousemove', onMouseMove);
      };
    };
    const cleanup = init() || setTimeout(init, 500);
    return () => { if (typeof cleanup === 'function') cleanup(); };
  }, [trip]);
  const [shareMessage, setShareMessage] = useState('');
  const [collaborators, setCollaborators] = useState([]);
  const [tripOwner, setTripOwner] = useState(null);

  useEffect(() => {
    fetchTrip();
    fetchExpenses();
    fetchCollaborators();
  }, [id]);

  const fetchExpenses = async () => {
    try {
      const res = await axios.get(`${API}/trips/${id}/expenses`);
      setExpenses(res.data);
    } catch (err) {
      console.error('Error fetching expenses:', err);
    }
  };

  const fetchCollaborators = async () => {
    try {
      const res = await axios.get(`${API}/trips/${id}/collaborators`);
      const ownerRes = await axios.get(`${API}/trips/${id}/owner`);
      setTripOwner(ownerRes.data);
      setCollaborators(res.data);
    } catch (err) {
      console.error('Error fetching collaborators:', err);
    }
  };

  const handleShare = async () => {
    if (!shareEmail) return;
    try {
      const res = await axios.post(`${API}/trips/${id}/share`, { email: shareEmail });
      setShareMessage(`✓ Trip shared with ${res.data.collaborator.name}`);
      setShareEmail('');
      fetchCollaborators();
    } catch (err) {
      setShareMessage(`✗ ${err.response?.data?.error || 'Failed to share trip'}`);
    }
  };

  const fetchTrip = async () => {
    try {
      const res = await axios.get(`${API}/trips/${id}`);
      setTrip(res.data);
    } catch (err) {
      console.error('Error fetching trip:', err);
    } finally {
      setLoading(false);
    }
  };

  const saveTrip = async () => {
    try {
      const res = await axios.put(`${API}/trips/${id}`, tripForm);
      setTrip(res.data);
      setEditingTrip(false);
    } catch (err) {
      console.error('Error updating trip:', err);
      alert('Error saving trip.');
    }
  };

  const statusLabel = (status) => {
    if (status === 'planning') return 'Phase: Plan (trip planning)';
    if (status === 'active') return 'Phase: Go (trip underway)';
    if (status === 'complete') return 'Phase: Remember (trip complete)';
    return status;
  };

  if (loading) return <div style={{ padding: '2rem' }}>Loading...</div>;
  if (!trip) return <div style={{ padding: '2rem' }}>Trip not found.</div>;

  const tabs = ['Dashboard', 'Expenses', 'Itinerary', 'Daily Spend', 'Checklist', 'Journal', 'Points', 'Tools'];

  const tabSubtitle = (tab) => {
    const phase = trip.status || 'planning';
    const subtitles = {
      planning: {
        'Dashboard': 'Budget & trip overview',
        'Expenses': 'Add bookings & point payments',
        'Itinerary': 'Build your day-by-day plan',
        'Daily Spend': 'Set your daily budget',
        'Checklist': 'Pre-trip tasks to complete',
        'Journal': 'Ready for your notes',
        'Points': 'Tracks redemptions from Expenses',
        'Tools': 'CPP analyzer & more',
      },
      active: {
        'Dashboard': "Today's overview",
        'Expenses': 'Track payments as you go',
        'Itinerary': "Today's schedule",
        'Daily Spend': 'Log your spending',
        'Checklist': 'Tasks to do on the trip',
        'Journal': 'Capture memories now',
        'Points': 'Points used from Expenses',
        'Tools': 'Planning tools',
      },
      complete: {
        'Dashboard': 'Trip summary & analysis',
        'Expenses': 'Review what you spent',
        'Itinerary': 'Your trip timeline',
        'Daily Spend': 'Spending breakdown',
        'Checklist': 'Post-trip follow-ups',
        'Journal': 'Your travel memories',
        'Points': 'Redemption analysis',
        'Tools': 'Analysis tools',
      }
    };
    return subtitles[phase]?.[tab] || '';
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F8F7F4' }}>

      {/* ── HEADER ── */}
      <div style={{ background: '#1B2A4A', color: 'white', padding: '0.875rem 2rem' }}>
        <div style={{ maxWidth: '960px', margin: '0 auto' }}>

          {/* Header row: logo+nav | trip info | edit */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>

            {/* Left — logo + My Trips */}
            <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
              <img src="/logo-horizontal.png" alt="Ventaro"
                onClick={() => navigate('/')}
                style={{ height: '88px', width: 'auto', filter: 'brightness(0) invert(1)', cursor: 'pointer' }} />
              <button onClick={() => navigate('/trips')}
                style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.55)', cursor: 'pointer', fontSize: '12px', padding: 0, letterSpacing: '0.02em' }}>
                ← My Trips
              </button>
            </div>

            {/* Center — trip info */}
            <div style={{ flex: 1, textAlign: 'center', padding: '0 1.5rem' }}>
              <div style={{ fontSize: '22px', fontWeight: '700', color: 'white', lineHeight: 1.2, marginBottom: '4px' }}>{trip.name}</div>
              <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.65)', marginBottom: '6px' }}>
                {formatDate(trip.startDate)} to {formatDate(trip.endDate)}
              </div>
              {trip.status && (
                <span style={{ background: 'rgba(255,255,255,0.15)', padding: '4px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', color: 'rgba(255,255,255,0.9)' }}>
                  {trip.status === 'complete' ? 'Completed Trip' : trip.status === 'active' ? 'Trip in Progress' : 'Planning This Trip'}
                </span>
              )}
              <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.65)', marginTop: '8px', maxWidth: '420px', marginLeft: 'auto', marginRight: 'auto' }}>
                {trip.status === 'complete' ? (
                  <>Review what you spent, how your points performed,<br />and what to plan better next time.</>
                ) : trip.status === 'active' ? (
                  "You're on the trip! Track daily spend, check your itinerary, and capture memories."
                ) : (
                  <>Add expenses, build your itinerary, and set your budget<br />before you depart.</>
                )}
                {countdown() && <span style={{ marginLeft: '8px', fontWeight: '600', color: '#FFD98A' }}>· {countdown().text}</span>}
              </div>
            </div>

            {/* Right — share + edit */}
            <div style={{ flexShrink: 0, display: 'flex', gap: '8px', flexDirection: 'column', alignItems: 'flex-end' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => { setShowShare(!showShare); setShareMessage(''); }}
                  style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.3)', color: 'white', cursor: 'pointer', fontSize: '12px', padding: '5px 12px', borderRadius: '6px' }}>
                  👥 Share
                </button>
                <button
                  onClick={() => {
                    setTripForm({
                      name: trip.name, startDate: trip.startDate || '', endDate: trip.endDate || '',
                      tripBudget: trip.tripBudget || '', dailyBudget: trip.dailyBudget || '',
                      status: trip.status, cppBenchmark: trip.cppBenchmark || 1.5,
                      country: trip.country || 'United States', countryCode: trip.countryCode || 'US', localCurrency: trip.localCurrency || 'USD', currencyCode: trip.currencyCode || 'USD', exchangeRate: trip.exchangeRate || 1
                    });
                    setEditingTrip(true);
                  }}
                  style={{ background: 'rgba(201,168,76,0.25)', border: '1px solid rgba(201,168,76,0.5)', color: '#C9A84C', cursor: 'pointer', fontSize: '12px', padding: '5px 12px', borderRadius: '6px' }}>
                  Edit trip
                </button>
              </div>
              {collaborators.length > 0 && (() => {
                const currentUser = getUser();
                const isOwner = tripOwner && currentUser && tripOwner.email === currentUser.email;
                return (
                  <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)' }}>
                    {isOwner
                      ? `Shared with: ${collaborators.map(c => c.name).join(', ')}`
                      : `Shared by: ${tripOwner?.name || 'trip owner'}`}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Share trip panel */}
          {showShare && (
            <div style={{ marginTop: '12px', background: 'rgba(0,0,0,0.15)', borderRadius: '10px', padding: '14px' }}>
              <div style={{ fontSize: '13px', fontWeight: '600', color: 'white', marginBottom: '10px' }}>Share this trip</div>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                <input
                  type="email" value={shareEmail}
                  onChange={e => setShareEmail(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleShare()}
                  placeholder="Enter their Ventaro email address"
                  style={{ flex: 1, padding: '7px 10px', fontSize: '13px', borderRadius: '6px', border: 'none' }} />
                <button onClick={handleShare}
                  style={{ padding: '7px 16px', background: '#C9A84C', color: '#111C33', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: '600' }}>
                  Invite
                </button>
                <button onClick={() => { setShowShare(false); setShareMessage(''); }}
                  style={{ padding: '7px 12px', background: 'transparent', border: '1px solid rgba(255,255,255,0.3)', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', color: 'white' }}>
                  Cancel
                </button>
              </div>
              {shareMessage && (
                <div style={{ fontSize: '12px', color: shareMessage.startsWith('✓') ? '#C9A84C' : '#ff8888', marginTop: '4px' }}>
                  {shareMessage}
                </div>
              )}
              {collaborators.length > 0 && (
                <div style={{ marginTop: '10px' }}>
                  <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Currently shared with</div>
                  {collaborators.map(c => (
                    <div key={c._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', color: 'rgba(255,255,255,0.8)', marginBottom: '4px' }}>
                      <span>{c.name} · {c.email}</span>
                      <button onClick={async () => {
                        await axios.delete(`${API}/trips/${id}/collaborators/${c._id}`);
                        fetchCollaborators();
                      }} style={{ fontSize: '11px', padding: '2px 8px', border: '1px solid rgba(255,100,100,0.4)', borderRadius: '4px', background: 'transparent', color: 'rgba(255,100,100,0.8)', cursor: 'pointer' }}>
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Edit trip form */}
          {editingTrip && (
            <div style={{ marginTop: '12px', background: 'rgba(0,0,0,0.15)', borderRadius: '10px', padding: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.8)', marginBottom: '3px' }}>Trip name</label>
                  <input value={tripForm.name || ''} onChange={e => setTripForm({ ...tripForm, name: e.target.value })}
                    style={{ width: '100%', padding: '7px 10px', fontSize: '13px', borderRadius: '6px', border: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.8)', marginBottom: '3px' }}>Start date</label>
                  <input type="date" value={tripForm.startDate || ''} onChange={e => setTripForm({ ...tripForm, startDate: e.target.value })}
                    style={{ width: '100%', padding: '7px 10px', fontSize: '13px', borderRadius: '6px', border: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.8)', marginBottom: '3px' }}>End date</label>
                  <input type="date" value={tripForm.endDate || ''} onChange={e => setTripForm({ ...tripForm, endDate: e.target.value })}
                    style={{ width: '100%', padding: '7px 10px', fontSize: '13px', borderRadius: '6px', border: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.8)', marginBottom: '3px' }}>Total cash budget ($)</label><div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.75)', marginTop: '3px', marginBottom: '6px' }}>Most cash you can spend out of pocket on the whole trip, including daily spending. Points-covered bookings count only for the cash paid.</div>
                  <input type="number" value={tripForm.tripBudget || ''} onChange={e => setTripForm({ ...tripForm, tripBudget: parseFloat(e.target.value) || '' })}
                    placeholder="e.g. 25000" style={{ width: '100%', padding: '7px 10px', fontSize: '13px', borderRadius: '6px', border: 'none' }} />
                  
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.8)', marginBottom: '3px' }}>Daily Spend Budget, per day ($)</label><div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.75)', marginTop: '3px', marginBottom: '6px' }}>Amount you can spend each day on souvenirs, meals, gas and tolls, incidentals, etc.</div>
                  <input type="number" value={tripForm.dailyBudget || ''} onChange={e => setTripForm({ ...tripForm, dailyBudget: parseFloat(e.target.value) || '' })}
                    placeholder="e.g. 200" style={{ width: '100%', padding: '7px 10px', fontSize: '13px', borderRadius: '6px', border: 'none' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.8)', marginBottom: '3px' }}>Cpp benchmark</label>
                  <input type="number" step="0.1" value={tripForm.cppBenchmark || ''} onChange={e => setTripForm({ ...tripForm, cppBenchmark: parseFloat(e.target.value) || '' })}
                    placeholder="e.g. 1.5" style={{ width: '100%', padding: '7px 10px', fontSize: '13px', borderRadius: '6px', border: 'none' }} />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.8)', marginBottom: '3px' }}>Destination country</label><div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.75)', marginTop: '3px', marginBottom: '6px' }}>Auto-sets the local currency.</div>
                  <CountrySelector
                    value={tripForm.country || ''}
                    onChange={country => setTripForm({ ...tripForm,
                      country: country.name,
                      countryCode: country.code,
                      localCurrency: country.currencyCode,
                      currencyCode: country.currencyCode,
                      exchangeRate: country.currencyCode === 'USD' ? 1 : tripForm.exchangeRate
                    })}
                  />
                  {tripForm.localCurrency && tripForm.localCurrency !== 'USD' && (
                    <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.6)', marginTop: '4px' }}>
                      Local currency: <span style={{ color: '#D39A4A', fontWeight: '600' }}>{tripForm.localCurrency}</span>
                    </div>
                  )}
                  {tripForm.localCurrency === 'USD' && (
                    <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.6)', marginTop: '4px' }}>
                      ✓ Domestic trip — no currency conversion needed
                    </div>
                  )}
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.8)', marginBottom: '3px' }}>How many {tripForm.localCurrency || 'local currency units'} equal 1 US dollar?</label><div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.75)', marginTop: '3px', marginBottom: '6px' }}>Update as rates change. Paid expenses lock in their USD value at time of entry.</div>
                  <input type="number" step="0.01" value={tripForm.exchangeRate || ''} onChange={e => setTripForm({ ...tripForm, exchangeRate: parseFloat(e.target.value) || 1 })}
                    placeholder="e.g. 149.50" style={{ width: '100%', padding: '7px 10px', fontSize: '13px', borderRadius: '6px', border: 'none' }} />
                  
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.8)', marginBottom: '3px' }}>Status</label>
                  <select value={tripForm.status || 'planning'} onChange={e => setTripForm({ ...tripForm, status: e.target.value })}
                    style={{ width: '100%', padding: '7px 10px', fontSize: '13px', borderRadius: '6px', border: 'none' }}>
                    <option value="planning">🗓 Plan — trip is being planned</option>
                    <option value="active">✈ Go — trip is underway</option>
                    <option value="complete">📸 Remember — trip is complete</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={saveTrip}
                  style={{ padding: '6px 16px', background: '#C9A84C', color: '#111C33', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: '600' }}>
                  Save changes
                </button>
                <button onClick={() => setEditingTrip(false)}
                  style={{ padding: '6px 16px', background: 'transparent', border: '1px solid rgba(255,255,255,0.3)', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', color: 'white' }}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── TAB NAV ── */}
      <div style={{ background: 'white', borderBottom: '1px solid #E8E6E1', boxShadow: '0 1px 4px rgba(27,42,74,0.06)', position: 'relative' }}>
        {/* Left scroll button */}
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, zIndex: 2, display: 'flex', alignItems: 'stretch' }}>
          <button
            onClick={() => { const el = document.getElementById('tab-scroll-container'); if (el) el.scrollBy({ left: -150, behavior: 'smooth' }); }}
            style={{ background: '#1B2A4A', border: 'none', color: 'white', width: '32px', cursor: 'pointer', fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            ‹
          </button>
          <div style={{ width: '40px', background: 'linear-gradient(to left, transparent, white)', pointerEvents: 'none' }} />
        </div>
        {/* Fade + scroll button */}
        <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, zIndex: 2, display: 'flex', alignItems: 'stretch' }}>
          <div style={{ width: '40px', background: 'linear-gradient(to right, transparent, white)', pointerEvents: 'none' }} />
          <button
            onClick={() => { const el = document.getElementById('tab-scroll-container'); if (el) el.scrollBy({ left: 150, behavior: 'smooth' }); }}
            style={{ background: '#1B2A4A', border: 'none', color: 'white', width: '32px', cursor: 'pointer', fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            ›
          </button>
        </div>
        <div id="tab-scroll-container" style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', overflowX: 'auto', scrollbarWidth: 'none', paddingRight: '32px' }}>
          {tabs.map(tab => {
            const key = tab.toLowerCase().replace(' ', '-');
            return (
              <button key={tab}
                onClick={() => { setActiveTab(key); window.location.hash = key; }}
                style={{
                  padding: '10px 18px 12px', fontSize: '13px', border: 'none',
                  background: tab === 'Dashboard' && activeTab !== key ? 'rgba(201,168,76,0.08)' : 'transparent',
                  cursor: 'pointer', whiteSpace: 'nowrap',
                  borderBottom: activeTab === key ? '2px solid #C9A84C' : tab === 'Dashboard' ? '2px solid rgba(201,168,76,0.3)' : '2px solid transparent',
                  color: activeTab === key ? '#1B2A4A' : tab === 'Dashboard' ? '#C9A84C' : '#8A9AB5',
                  fontWeight: activeTab === key ? '700' : tab === 'Dashboard' ? '700' : '400',
                  transition: 'all 0.2s', textAlign: 'center'
                }}>
                <div>{tab}</div>
                <div style={{ fontSize: '10px', color: activeTab === key ? '#C9A84C' : '#aaa', marginTop: '2px', fontWeight: '400' }}>{tabSubtitle(tab)}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── CONTENT ── */}
      <div style={{ maxWidth: '960px', margin: '0 auto', padding: '2rem 1rem' }}>
        {activeTab === 'dashboard' && <DashboardTab tripId={id} trip={trip} />}
        {activeTab === 'expenses' && <ExpensesTab tripId={id} localCurrency={(trip.localCurrency && trip.localCurrency !== 'USD' ? trip.localCurrency : trip.currencyCode) || 'USD'} exchangeRate={trip.exchangeRate || 1} onExpenseChange={fetchExpenses} />}
        {activeTab === 'itinerary' && <ItineraryTab tripId={id} trip={trip} />}
        {activeTab === 'daily-spend' && <DailySpendTab tripId={id} dailyBudget={trip.dailyBudget || 200} localCurrency={(trip.localCurrency && trip.localCurrency !== 'USD' ? trip.localCurrency : trip.currencyCode) || 'USD'} exchangeRate={trip.exchangeRate || 1} />}
        {activeTab === 'checklist' && <ChecklistTab tripId={id} tripStartDate={trip.startDate} tripEndDate={trip.endDate} tripName={trip.name} />}
        {activeTab === 'journal' && <JournalTab tripId={id} />}
        {activeTab === 'points' && <PointsTab tripId={id} expenses={expenses} />}
        {activeTab === 'tools' && <ToolsTab trip={trip} tripId={id} />}
      </div>

    </div>
  );
}

export default TripDetailPage;
