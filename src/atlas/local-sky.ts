export function localSky(date: Date) {
  const hour = date.getHours()
  const month = date.getMonth()
  const season = ['winter', 'spring', 'summer', 'autumn'][
    Math.floor(((month + 1) % 12) / 3)
  ]
  if (hour >= 5 && hour < 8)
    return { phase: 'dawn', greeting: 'Good morning', season }
  if (hour >= 8 && hour < 17)
    return {
      phase: 'daylight',
      greeting: hour < 12 ? 'Good morning' : 'Good afternoon',
      season,
    }
  if (hour >= 17 && hour < 20)
    return { phase: 'dusk', greeting: 'Good evening', season }
  return { phase: 'night', greeting: 'Good evening', season }
}
