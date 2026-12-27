import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, Plus, Search, Users, X } from 'lucide-react';
import { StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { api } from '../services/api';
import type { AppView, AuthUser, EventItem } from '../types';

interface EventsViewProps {
  user: AuthUser | null;
  mode?: 'all' | 'registrations';
  onNavigate: (view: AppView) => void;
  onRefreshNotifications?: () => void;
}

export function EventsView({ user, mode = 'all', onNavigate, onRefreshNotifications }: EventsViewProps) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [attendees, setAttendees] = useState<
    Array<{ userId: number; fullName: string; branch: string; semester: number; registeredAt: string }>
  >([]);
  const [attendeesOpen, setAttendeesOpen] = useState(false);

  // Admin Create/Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [formCategory, setFormCategory] = useState('Workshop');
  const [eventDate, setEventDate] = useState('2026-12-15');
  const [eventTime, setEventTime] = useState('15:00 - 17:30');
  const [venue, setVenue] = useState('Innovation Auditorium');
  const [deadline, setDeadline] = useState('2026-12-14T23:59:00');
  const [capacity, setCapacity] = useState(60);
  const [status, setStatus] = useState<'OPEN' | 'CLOSED' | 'COMPLETED'>('OPEN');

  const loadEvents = async () => {
    setLoading(true);
    setError('');
    try {
      if (mode === 'registrations' && user) {
        const res = await api.getMyRegistrations();
        setEvents(res.items.map((r) => ({ ...r, status: (r.eventStatus as any) || 'OPEN', isRegistered: true, description: r.summary })));
      } else {
        const res = await api.getEvents({ search, category });
        setEvents(res.items);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [mode, category]);

  const handleRegister = async (eventId: number) => {
    if (!user) {
      onNavigate('login');
      return;
    }
    setError('');
    try {
      await api.registerForEvent(eventId);
      onRefreshNotifications?.();
      await loadEvents();
      if (selectedEvent?.id === eventId) {
        const updated = await api.getEvent(eventId);
        setSelectedEvent(updated.event);
      }
    } catch (err: any) {
      setError(err?.message || 'Registration failed.');
    }
  };

  const handleCancel = async (eventId: number) => {
    setError('');
    try {
      await api.cancelEventRegistration(eventId);
      await loadEvents();
      if (selectedEvent?.id === eventId) {
        const updated = await api.getEvent(eventId);
        setSelectedEvent(updated.event);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not cancel registration.');
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        title,
        summary,
        description,
        category: formCategory,
        eventDate,
        eventTime,
        venue,
        registrationDeadline: deadline,
        capacity,
        status,
      };
      if (editingId) {
        await api.updateEvent(editingId, payload);
      } else {
        await api.createEvent(payload);
      }
      setFormOpen(false);
      setEditingId(null);
      loadEvents();
    } catch (err: any) {
      setError(err?.message || 'Could not save event.');
    }
  };

  const openAttendees = async (eventId: number) => {
    const res = await api.getEventAttendees(eventId);
    setAttendees(res.items);
    setAttendeesOpen(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DDD6C8] pb-5">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">
            {mode === 'registrations' ? 'My Schedule' : 'Technical Calendar'}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#171916]">
            {mode === 'registrations' ? 'My Event Registrations' : 'Workshops, Hackathons & Seminars'}
          </h2>
          <p className="text-sm text-[#5E5C54] mt-1">
            {mode === 'registrations'
              ? 'Confirmed seats and upcoming sessions you are registered to attend.'
              : 'Live seat availability with enforced deadlines and duplicate prevention.'}
          </p>
        </div>

        {user?.role === 'ADMIN' && mode === 'all' && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setTitle('');
              setSummary('');
              setDescription('');
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#171916] text-[#F6F3EC] text-sm font-semibold hover:bg-[#D94E28] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Create Event</span>
          </button>
        )}
      </div>

      {mode === 'all' && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {['', 'Workshop', 'Hackathon', 'Seminar', 'Competition'].map((cat) => (
              <button
                key={cat || 'all'}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  category === cat
                    ? 'bg-[#171916] text-[#F6F3EC]'
                    : 'bg-[#EFEAE0] text-[#5E5C54] hover:text-[#171916]'
                }`}
              >
                {cat || 'All Events'}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadEvents();
            }}
            className="relative w-full md:w-72"
          >
            <Search className="w-4 h-4 text-[#5E5C54] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events or venue..."
              className="w-full pl-9 pr-3 py-2 bg-[#FAF8F4] border border-[#DDD6C8] text-sm"
            />
          </form>
        </div>
      )}

      {error && (
        <div className="p-4 border border-[#D94E28] bg-[#D94E28]/10 text-sm text-[#B83A18]" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 border border-[#DDD6C8] bg-[#FAF8F4] text-sm text-[#5E5C54]">Loading events...</div>
      ) : events.length === 0 ? (
        <div className="p-10 border border-[#DDD6C8] bg-[#FAF8F4] text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[#171916]">
            {mode === 'registrations' ? 'No active event registrations' : 'No events found'}
          </p>
          {mode === 'registrations' && (
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="px-4 py-2 bg-[#171916] text-[#F6F3EC] text-xs font-semibold hover:bg-[#D94E28] cursor-pointer"
            >
              Explore Upcoming Events
            </button>
          )}
        </div>
      ) : (
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((evt) => {
            const isFull = evt.registeredCount >= evt.capacity;
            const fillPct = Math.min(100, Math.round((evt.registeredCount / Math.max(1, evt.capacity)) * 100));
            const deadlinePassed = new Date(evt.registrationDeadline).getTime() < Date.now();
            const canRegister = !evt.isRegistered && evt.status === 'OPEN' && !isFull && !deadlinePassed;

            return (
              <StaggerItem key={evt.id}>
              <article className="h-full border border-[#DDD6C8] bg-[#FAF8F4] editorial-card-hover flex flex-col justify-between">
                <div className="p-6 space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono text-[#5E5C54]">
                    <span className="text-[#B83A18] font-semibold">{evt.category}</span>
                    <span className="tabular-nums">
                      {evt.registeredCount}/{evt.capacity} seats
                    </span>
                  </div>

                  <div className="w-full h-1 bg-[#E9E3D8] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        isFull || fillPct >= 90 ? 'bg-[#D94E28]' : 'bg-[#5D6939]'
                      }`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedEvent(evt)}
                    className="text-left font-display text-xl font-bold text-[#171916] hover:text-[#D94E28] cursor-pointer"
                  >
                    {evt.title}
                  </button>

                  <p className="text-sm text-[#5E5C54] leading-relaxed">{evt.summary}</p>

                  <div className="pt-2 space-y-1.5 text-xs text-[#5E5C54]">
                    <p className="flex items-center gap-2 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[#5D6939]" />
                      <span>
                        {evt.eventDate} · {evt.eventTime}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#5D6939]" />
                      <span>{evt.venue}</span>
                    </p>
                    <p className="flex items-center gap-2 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#5D6939]" />
                      <span>Deadline: {evt.registrationDeadline.slice(0, 16).replace('T', ' ')}</span>
                    </p>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-[#DDD6C8] bg-[#F6F3EC] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(evt)}
                    className="text-xs font-semibold text-[#171916] hover:text-[#D94E28] cursor-pointer"
                  >
                    View Details
                  </button>

                  {evt.isRegistered ? (
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5D6939]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Registered</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCancel(evt.id)}
                        className="text-xs text-[#B83A18] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={user ? !canRegister : false}
                      onClick={() => handleRegister(evt.id)}
                      className="px-4 py-1.5 text-xs font-semibold bg-[#171916] text-[#F6F3EC] hover:bg-[#D94E28] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {!user
                        ? 'Sign In to Register'
                        : isFull
                        ? 'Capacity Full'
                        : deadlinePassed
                        ? 'Deadline Passed'
                        : evt.status !== 'OPEN'
                        ? evt.status
                        : 'Register Seat'}
                    </button>
                  )}
                </div>
              </article>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      )}

      {/* Event Details Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-[#171916]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] border border-[#171916] max-w-2xl w-full p-6 md:p-8 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#B83A18]">
                  {selectedEvent.category} · {selectedEvent.status}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#171916] mt-1">{selectedEvent.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="p-1 text-[#5E5C54] hover:text-[#171916] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-[#DDD6C8] py-4 text-xs">
              <div>
                <p className="text-[#5E5C54]">Date</p>
                <p className="font-mono font-semibold text-[#171916] mt-0.5 tabular-nums">{selectedEvent.eventDate}</p>
              </div>
              <div>
                <p className="text-[#5E5C54]">Time</p>
                <p className="font-mono font-semibold text-[#171916] mt-0.5 tabular-nums">{selectedEvent.eventTime}</p>
              </div>
              <div>
                <p className="text-[#5E5C54]">Venue</p>
                <p className="font-semibold text-[#171916] mt-0.5">{selectedEvent.venue}</p>
              </div>
              <div>
                <p className="text-[#5E5C54]">Capacity</p>
                <p className="font-mono font-semibold text-[#171916] mt-0.5 tabular-nums">
                  {selectedEvent.registeredCount} / {selectedEvent.capacity}
                </p>
              </div>
            </div>

            <p className="text-sm text-[#171916] leading-relaxed whitespace-pre-line">
              {selectedEvent.description}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {user?.role === 'ADMIN' ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAttendees(selectedEvent.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#DDD6C8] bg-[#EFEAE0] cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Attendee Roster</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(selectedEvent.id);
                      setTitle(selectedEvent.title);
                      setSummary(selectedEvent.summary);
                      setDescription(selectedEvent.description);
                      setFormCategory(selectedEvent.category);
                      setEventDate(selectedEvent.eventDate);
                      setEventTime(selectedEvent.eventTime);
                      setVenue(selectedEvent.venue);
                      setDeadline(selectedEvent.registrationDeadline);
                      setCapacity(selectedEvent.capacity);
                      setStatus((selectedEvent.status as any) || 'OPEN');
                      setSelectedEvent(null);
                      setFormOpen(true);
                    }}
                    className="px-3 py-2 text-xs font-semibold border border-[#DDD6C8] cursor-pointer"
                  >
                    Edit Event
                  </button>
                </div>
              ) : (
                <span />
              )}

              {selectedEvent.isRegistered ? (
                <button
                  type="button"
                  onClick={() => handleCancel(selectedEvent.id)}
                  className="px-4 py-2 text-xs font-semibold border border-[#D94E28] text-[#B83A18] cursor-pointer"
                >
                  Cancel My Registration
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleRegister(selectedEvent.id)}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#D94E28] text-[#FAF8F4] hover:bg-[#B83A18] cursor-pointer"
                >
                  {user ? 'Confirm Registration' : 'Sign In to Register'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Attendee Roster Modal */}
      {attendeesOpen && (
        <div className="fixed inset-0 z-50 bg-[#171916]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] border border-[#171916] max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#DDD6C8] pb-3">
              <h3 className="font-display text-lg font-bold">Confirmed Attendees ({attendees.length})</h3>
              <button type="button" onClick={() => setAttendeesOpen(false)} className="p-1 text-[#5E5C54] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-[#DDD6C8]">
              {attendees.length === 0 ? (
                <p className="py-4 text-sm text-[#5E5C54]">No confirmed attendees yet.</p>
              ) : (
                attendees.map((a) => (
                  <div key={a.userId} className="py-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-semibold text-[#171916]">{a.fullName}</p>
                      <p className="text-xs text-[#5E5C54]">
                        {a.branch} · Sem {a.semester}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#5E5C54] tabular-nums">
                      {a.registeredAt.slice(0, 10)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Event Form Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-[#171916]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] border border-[#171916] max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#DDD6C8] pb-3">
              <h3 className="font-display text-lg font-bold">{editingId ? 'Edit Event' : 'Create Technical Event'}</h3>
              <button type="button" onClick={() => setFormOpen(false)} className="p-1 text-[#5E5C54] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Event Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Category</label>
                  <input
                    type="text"
                    required
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Capacity</label>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Time Window</label>
                  <input
                    type="text"
                    required
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Venue</label>
                  <input
                    type="text"
                    required
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">
                    Registration Deadline
                  </label>
                  <input
                    type="text"
                    required
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    placeholder="YYYY-MM-DDTHH:MM:00"
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm font-mono"
                  />
                </div>
              </div>

              {editingId && (
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="CLOSED">CLOSED</option>
                    <option value="COMPLETED">COMPLETED</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Short Summary</label>
                <input
                  type="text"
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-[#5E5C54] mb-1">Full Description</label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-xs font-semibold border border-[#DDD6C8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#171916] text-[#F6F3EC] text-xs font-semibold hover:bg-[#D94E28] cursor-pointer"
                >
                  {editingId ? 'Save Event' : 'Publish Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
