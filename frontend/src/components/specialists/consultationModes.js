export function getAvailableConsultationModes(specialist) {
  const modes = []
  if (specialist?.supportsClinic !== false) modes.push('clinic')
  if (specialist?.supportsOnline === true) modes.push('online')
  return modes
}

export function getConsultationModeLabel(mode) {
  if (mode === 'online') return 'عبر الإنترنت'
  if (mode === 'clinic' || mode == null) return 'في العيادة'
  return 'غير محدد'
}
