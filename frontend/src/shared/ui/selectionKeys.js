// 화살표와 Home/End로 탭 또는 단일 선택 그룹을 이동한다.
export function moveSelection(event) {
  const role = event.target.getAttribute('role')
  const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key]
  if ((role !== 'tab' && role !== 'radio') || (!step && event.key !== 'Home' && event.key !== 'End')) return

  const items = [...event.currentTarget.querySelectorAll(`[role="${role}"]:not(:disabled)`)]
  const current = items.indexOf(event.target)
  if (current < 0) return
  event.preventDefault()
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (current + step + items.length) % items.length
  items[next].focus()
  if (next !== current) items[next].click()
}
