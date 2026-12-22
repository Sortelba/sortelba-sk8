import React, { useState } from 'react';
import Modal from './Modal';

// Beträge sind Cent. Alles mit „?“ fehlt bei älteren Einträgen.
export interface ExcursionExtra {
    id: string;
    name: string;
    mode: 'wahl' | 'inklusive' | 'vorort';
    price: number;
    text?: string;
}

export interface Excursion {
    id?: string;
    date: string;
    day?: string;
    location: string;
    status: string;
    isAvailable: boolean;
    start?: string;
    end?: string;
    duration?: string;
    meet?: string;
    info?: string;
    price?: number;
    seats?: number;
    extras?: ExcursionExtra[];
}

export interface ExcursionData {
    excursionsEnabled: boolean;
    schedule: Excursion[];
}

interface ExcursionModalProps {
    schedule: Excursion[];
    onClose: () => void;
    onRequest: (subject: string, booking: string) => void;
}

export const formatPrice = (cents: number) =>
    cents === 0 ? 'Kostenlos' : `€${cents % 100 ? (cents / 100).toFixed(2).replace('.', ',') : cents / 100}`;

const today = () => {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};
const isPast = (trip: Excursion) => Boolean(trip.day && trip.day < today());
export const isBookable = (trip: Excursion) => trip.isAvailable && !isPast(trip);

const timeOf = (trip: Excursion) => (trip.start ? (trip.end ? `${trip.start} bis ${trip.end} Uhr` : `ab ${trip.start} Uhr`) : '');
const freeSeats = (trip: Excursion) => Number(trip.status.match(/^\d+/)?.[0]) || 1;

const statusColor = (trip: Excursion) => {
    if (isBookable(trip)) return 'text-green-700';
    return /ausgebucht|abgesagt/i.test(trip.status) && !isPast(trip) ? 'text-red-600' : 'text-gray-500';
};

const describeExtra = (extra: ExcursionExtra) => {
    if (extra.mode === 'inklusive') return `${extra.name} im Preis enthalten`;
    if (extra.mode === 'vorort') return `${extra.name}: ${extra.price ? `${formatPrice(extra.price)}, ` : ''}zahlst du selbst vor Ort`;
    return `${extra.name} dazubuchbar: ${formatPrice(extra.price)}`;
};

const selectClass = 'bg-white border border-gray-300 rounded-md py-2 px-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-primary';

const BookingForm: React.FC<{ trip: Excursion; onRequest: ExcursionModalProps['onRequest'] }> = ({ trip, onRequest }) => {
    const [persons, setPersons] = useState(1);
    const [chosen, setChosen] = useState<Record<string, number>>({});
    const options = (trip.extras ?? []).filter((extra) => extra.mode === 'wahl');
    const numbers = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const amount = (extra: ExcursionExtra) => Math.min(chosen[extra.id] ?? 0, persons);
    const extrasTotal = options.reduce((sum, extra) => sum + amount(extra) * extra.price, 0);
    const total = trip.price === undefined ? null : trip.price * persons + extrasTotal;

    const changePersons = (next: number) => {
        // Wer für alle ausgewählt hat, bekommt das Extra auch für die neue Personenzahl.
        setChosen((old) => Object.fromEntries(Object.entries(old).map(([id, n]) => [id, n >= persons ? next : Math.min(n, next)])));
        setPersons(next);
    };

    const handleRequest = () => {
        const booked = options.filter((extra) => amount(extra) > 0);
        const lines = [
            `Ausflug: ${trip.location}`,
            `Termin: ${[trip.date, timeOf(trip)].filter(Boolean).join(', ')}`,
            `Personen: ${persons}`,
            trip.price !== undefined && `Preis pro Person: ${formatPrice(trip.price)}`,
            ...(trip.extras ?? []).filter((extra) => extra.mode !== 'wahl').map(describeExtra),
            ...booked.map((extra) => `Dazu: ${amount(extra)} × ${extra.name} (je ${formatPrice(extra.price)})`),
            total === null ? `Gesamt: auf Anfrage${extrasTotal ? `, Extras ${formatPrice(extrasTotal)}` : ''}` : `Gesamt: ${formatPrice(total)}`,
            trip.id && ['Buchungscode:', trip.id, `x${persons}`, ...booked.map((extra) => `${extra.id}:${amount(extra)}`)].join(' '),
        ];
        onRequest(`Anfrage Ausflug: ${trip.location} am ${trip.date}`, lines.filter(Boolean).join('\n'));
    };

    return (
        <div className="mt-4 pt-4 border-t border-gray-200 space-y-4">
            <label className="flex items-center justify-between gap-4 text-brand-dark font-semibold">
                <span>Personen</span>
                <select value={persons} onChange={(e) => changePersons(Number(e.target.value))} className={selectClass}>
                    {numbers(1, freeSeats(trip)).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
            </label>
            {options.map((extra) => (
                <label key={extra.id} className="flex items-center justify-between gap-4 p-3 rounded-lg border border-gray-200 bg-white cursor-pointer">
                    <span>
                        <span className="block font-semibold text-brand-dark">{extra.name} <span className="font-normal text-brand-gray">+{formatPrice(extra.price)}{persons > 1 && ' pro Person'}</span></span>
                        {extra.text && <span className="block text-sm">{extra.text}</span>}
                    </span>
                    {persons === 1 ? (
                        <input
                            type="checkbox"
                            checked={amount(extra) > 0}
                            onChange={(e) => setChosen({ ...chosen, [extra.id]: e.target.checked ? 1 : 0 })}
                            className="w-5 h-5 flex-shrink-0 accent-brand-primary"
                        />
                    ) : (
                        <select value={amount(extra)} onChange={(e) => setChosen({ ...chosen, [extra.id]: Number(e.target.value) })} className={selectClass} aria-label={`${extra.name}: Anzahl`}>
                            {numbers(0, persons).map((n) => <option key={n} value={n}>{n === 0 ? 'ohne' : `${n} ×`}</option>)}
                        </select>
                    )}
                </label>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-lg font-bold text-brand-dark" aria-live="polite">
                    Gesamt: {total === null ? `auf Anfrage${extrasTotal ? ` + ${formatPrice(extrasTotal)}` : ''}` : formatPrice(total)}
                </p>
                <button onClick={handleRequest} className="px-6 py-3 bg-brand-primary text-white font-bold rounded-lg hover:bg-blue-600 transition-colors duration-300">
                    Weiter zur Anfrage
                </button>
            </div>
        </div>
    );
};

const ExcursionModal: React.FC<ExcursionModalProps> = ({ schedule, onClose, onRequest }) => {
    const [open, setOpen] = useState<number | null>(null);
    const byDay = (a: Excursion, b: Excursion) => (a.day ?? '').localeCompare(b.day ?? '');
    const trips = [
        ...schedule.filter((trip) => !isPast(trip)).sort(byDay),
        ...schedule.filter(isPast).sort((a, b) => byDay(b, a)),
    ];

    return (
        <Modal isOpen onClose={onClose} title="Kommende Skatepark Ausflüge">
            <div className="p-6 sm:p-8">
                <div className="space-y-4 text-brand-gray">
                    <p>Hier findest du die nächsten geplanten Termine. Die Plätze sind begrenzt. Sei schnell und sichere dir deinen Platz!</p>
                    {trips.length > 0 ? (
                        <ul className="space-y-3 pt-4">
                            {trips.map((trip, index) => {
                                const bookable = isBookable(trip);
                                return (
                                    <li key={trip.id ?? `${trip.date}-${index}`} className={`p-4 rounded-lg border border-gray-200 ${bookable ? 'bg-brand-light' : 'bg-gray-100 text-gray-500'}`}>
                                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                                            <div className="min-w-0 flex-1">
                                                <p className={`font-bold ${bookable ? 'text-brand-dark' : ''}`}>{trip.location}</p>
                                                <p>{[trip.date, timeOf(trip)].filter(Boolean).join(', ')}</p>
                                                {trip.duration && <p>Dauer: {trip.duration}</p>}
                                                {bookable && trip.meet && <p>Treffpunkt: {trip.meet}</p>}
                                                {bookable && trip.extras?.map((extra) => <p key={extra.id}>{describeExtra(extra)}{extra.mode === 'inklusive' && extra.text ? ` (${extra.text})` : ''}</p>)}
                                                {bookable && trip.info && <p>{trip.info}</p>}
                                                <p className={`text-sm font-semibold ${statusColor(trip)}`}>{isPast(trip) ? 'Termin vorbei' : trip.seats && bookable ? `${trip.status} frei` : trip.status}</p>
                                            </div>
                                            <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2">
                                                {bookable && (
                                                    <p className="sm:text-right">
                                                        <span className="block text-2xl font-black text-brand-dark">{trip.price === undefined ? 'Auf Anfrage' : formatPrice(trip.price)}</span>
                                                        {Boolean(trip.price) && <span className="text-sm">pro Person</span>}
                                                    </p>
                                                )}
                                                <button
                                                    onClick={() => setOpen(open === index ? null : index)}
                                                    disabled={!bookable}
                                                    aria-expanded={open === index}
                                                    className="px-4 py-2 bg-blue-50 text-brand-primary font-bold rounded-lg hover:bg-blue-100 transition-colors duration-300 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed"
                                                >
                                                    {open === index ? 'Schließen' : 'Auswählen'}
                                                </button>
                                            </div>
                                        </div>
                                        {open === index && bookable && <BookingForm trip={trip} onRequest={onRequest} />}
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="text-center py-8">Aktuell sind keine neuen Ausflüge geplant. Schau bald wieder vorbei!</p>
                    )}
                    <p className="text-sm pt-2">Weitere Termine folgen in Kürze.</p>
                </div>
            </div>
        </Modal>
    );
};

export default ExcursionModal;
