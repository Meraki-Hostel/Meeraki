import { toEventInput, validateEvent, type EventFormValues } from '@/lib/eventForm';

const valid: EventFormValues = {
  title: 'Movie night', description: '', category: 'cultural', date: '2026-11-20',
  startTime: '18:00', endTime: '20:00', location: 'Terrace', capacity: '50', expectedAttendance: '0',
};
const errorsFor = (patch: Partial<EventFormValues>) => validateEvent({ ...valid, ...patch });

test('a complete form has no errors', () => {
  expect(validateEvent(valid)).toEqual({});
});

test('title needs 3 to 140 characters once trimmed', () => {
  expect(errorsFor({ title: '  ab ' }).title).toBeDefined();
  expect(errorsFor({ title: 'x'.repeat(141) }).title).toBeDefined();
  expect(errorsFor({ title: 'abc' }).title).toBeUndefined();
});

test('date must be a real calendar date', () => {
  expect(errorsFor({ date: '' }).date).toBeDefined();
  expect(errorsFor({ date: '2026-02-30' }).date).toBeDefined();
  expect(errorsFor({ date: '20-11-2026' }).date).toBeDefined();
});

test.each(['6pm', '24:00', '18:60', '9:00', ''])('times must be 24-hour HH:MM (%s)', (bad) => {
  expect(errorsFor({ startTime: bad }).startTime).toBeDefined();
  expect(errorsFor({ endTime: bad }).endTime).toBeDefined();
});

test('end must be after start', () => {
  expect(errorsFor({ startTime: '20:00', endTime: '20:00' }).endTime).toBeDefined();
  expect(errorsFor({ startTime: '22:00', endTime: '18:00' }).endTime).toBeDefined();
  expect(errorsFor({ startTime: '09:00', endTime: '09:01' }).endTime).toBeUndefined();
});

test('location is required', () => {
  expect(errorsFor({ location: '   ' }).location).toBeDefined();
});

test('capacity and attendance are whole numbers, attendance within capacity', () => {
  expect(errorsFor({ capacity: '' }).capacity).toBeDefined();
  expect(errorsFor({ capacity: '-1' }).capacity).toBeDefined();
  expect(errorsFor({ capacity: '2.5' }).capacity).toBeDefined();
  expect(errorsFor({ expectedAttendance: 'many' }).expectedAttendance).toBeDefined();
  expect(errorsFor({ capacity: '10', expectedAttendance: '11' }).expectedAttendance).toBeDefined();
  expect(errorsFor({ capacity: '10', expectedAttendance: '10' })).toEqual({});
  expect(errorsFor({ capacity: '0', expectedAttendance: '' })).toEqual({});
});

test('toEventInput trims text and converts numbers; blank attendance is 0', () => {
  expect(toEventInput({ ...valid, title: ' Movie night ', location: ' Terrace ', description: ' fun ', expectedAttendance: '' })).toEqual({
    title: 'Movie night', description: 'fun', category: 'cultural', date: '2026-11-20',
    startTime: '18:00', endTime: '20:00', location: 'Terrace', capacity: 50, expectedAttendance: 0,
  });
});
