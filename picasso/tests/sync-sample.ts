// The small camp the sync tests share: two Days, three Tracks, four activities.

import { camp, place } from './board-fixtures.ts'

export function sample() {
  let doc = camp(2, ['Hiboux', 'Loutres', 'Castors'])
  const [day1, day2] = doc.days.map((d) => d.id)
  const [hiboux, loutres, castors] = doc.tracks.map((t) => t.id)
  const id: Record<string, string> = {}
  const put = (what: string, activity: Parameters<typeof place>[1]) => {
    const [next, added] = place(doc, activity)
    doc = next
    id[what] = added
  }
  put('montage', { dayId: day1, trackId: hiboux, start: '09:00', end: '10:30', label: 'Montage' })
  put('atelier', { dayId: day1, trackId: hiboux, start: '11:00', end: '12:00', label: 'Atelier' })
  put('bois', { dayId: day1, trackId: loutres, start: '10:00', end: '11:00', label: 'Bois' })
  put('marche', { dayId: day2, trackId: castors, start: '09:30', end: '11:30', label: 'Marche' })
  return { doc, id, days: { day1, day2 }, tracks: { hiboux, loutres, castors } }
}
