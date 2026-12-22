import { NextResponse } from 'next/server';

const fallbackParse = (message) => {
  const text = message.toLowerCase();
  const timeMatch = text.match(/(?:after|post|from|starting at|at)\s*(\d{1,2})(?::\d{2})?\s*(am|pm)?/i) || text.match(/\b(10|11|12|1)\s*(am|pm)\b/i);
  let hour = timeMatch ? Number(timeMatch[1]) : null;
  if (hour === 1 && timeMatch?.[2]?.toLowerCase() === 'pm') hour = 13;
  if (hour === 12 && timeMatch?.[2]?.toLowerCase() === 'pm') hour = 12;
  if (hour === 10 && timeMatch?.[2]?.toLowerCase() === 'am') hour = 10;
  if (hour == null && /\b(today|all day)\b/.test(text)) hour = 10;
  const names = ['Patil', 'Kulkarni', 'Joshi', 'Deshmukh', 'Lab 1', 'Lab 2', 'Room 303', '303'];
  const resource = names.find(name => text.includes(name.toLowerCase()));
  const type = resource?.toLowerCase().includes('lab') ? 'lab' : resource?.toLowerCase().includes('room') || resource === '303' ? 'room' : 'faculty';
  const roomDown = /pc|computer|lab|room/.test(text) && /(down|unavailable|not working|fault|issue|closed)/.test(text);
  return { resource, type: roomDown && type === 'faculty' ? 'room' : type, from: hour, until: 13, clarification: !resource || !hour ? `Please specify the unavailable teacher or room and the time from which they are unavailable. For example: “Patil sir is on leave after 11 AM.”` : null, interpretation: resource && hour ? `${resource} is unavailable from ${hour}:00 for the remaining sample timetable.` : 'The disruption needs more information.' };
};

export async function POST(request) {
  try {
    const { message } = await request.json();
    if (!message || typeof message !== 'string') return NextResponse.json({ error: 'Please enter a disruption message.' }, { status: 400 });
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ ...fallbackParse(message), source: 'rule-based fallback', note: 'Add GEMINI_API_KEY to enable Gemini interpretation.' });

    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
    const prompt = `Extract a college timetable disruption from the user's sentence. Return ONLY valid JSON with keys resource (exact resource name or null), type (faculty, room, or lab), from (24-hour integer or null), until (24-hour integer, default 13), clarification (string or null), interpretation (short string). Use only these resources: Patil, Kulkarni, Joshi, Deshmukh, Lab 1, Lab 2, Room 303, 301, 302, 303. “after 11” means from 11:00. “after 11 AM” means from 11. For “Lab 2 PCs are down today”, type is lab and resource is Lab 2; if today is specified without a time, use 10 as the start of the sample day. Otherwise ask for a missing time. Do not guess missing details. User message: ${message}`;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } })
    });
    if (!response.ok) throw new Error(`Gemini API returned ${response.status}`);
    const payload = await response.json();
    const raw = payload.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('') || '';
    const parsed = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```$/, '').trim());
    return NextResponse.json({ ...parsed, source: 'Gemini' });
  } catch (error) {
    return NextResponse.json({ error: 'Gemini could not interpret this message. Please try again or use a clearer sentence.', detail: error.message }, { status: 502 });
  }
}
