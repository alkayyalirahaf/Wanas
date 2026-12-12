export function rolePath(role) {
  if (role === 'admin') return '/account/admin'
  if (role === 'specialist') return '/account/specialist'
  if (role === 'facilitator') return '/account/facilitator'
  return '/account/member'
}
