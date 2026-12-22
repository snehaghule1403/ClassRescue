export const initialTimetable = [
  { id: 'c1', time: '10–11', start: 10, end: 11, className: 'SY-A', subject: 'DSA', faculty: 'Patil', room: '301', type: 'lecture', changed: false },
  { id: 'c2', time: '11–12', start: 11, end: 12, className: 'SY-A', subject: 'DBMS Lab', faculty: 'Kulkarni', room: 'Lab 2', type: 'lab', changed: false },
  { id: 'c3', time: '11–12', start: 11, end: 12, className: 'SY-B', subject: 'DSA', faculty: 'Patil', room: '302', type: 'lecture', changed: false },
  { id: 'c4', time: '12–1', start: 12, end: 13, className: 'SY-B', subject: 'Maths', faculty: 'Joshi', room: '302', type: 'lecture', changed: false }
];

// Availability is copied exactly from the problem statement. The subject-eligibility
// entries are demo assumptions because the PDF does not provide faculty qualifications.
export const resources = {
  faculty: [
    { name: 'Patil', free: [], qualifiedFor: ['DSA'] },
    { name: 'Joshi', free: [[10, 12]], qualifiedFor: ['Maths'] },
    { name: 'Deshmukh', free: [[11, 13]], qualifiedFor: ['DSA', 'Maths', 'DBMS Lab'] },
    { name: 'Kulkarni', free: [[12, 13]], qualifiedFor: ['DBMS Lab'] }
  ],
  rooms: [
    { name: '301', kind: 'classroom', free: [] },
    { name: '302', kind: 'classroom', free: [] },
    { name: 'Lab 2', kind: 'lab', free: [] },
    { name: '303', kind: 'classroom', free: [[10, 13]] },
    { name: 'Lab 1', kind: 'lab', free: [[12, 13]] }
  ]
};
