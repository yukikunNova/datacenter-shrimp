const grid = document.querySelector<HTMLElement>('#species')!
const form = document.querySelector<HTMLFormElement>('#find')!
const items = Array.from(grid.querySelectorAll<HTMLElement>('.specimen'))
const kana = (value: string) =>
  value
    .normalize('NFKC')
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96))
    .toLowerCase()
function applyFilters() {
  const data = new FormData(form)
  const q = kana(String(data.get('keyword') ?? '').trim())
  const kind = data.get('type')
  const sort = String(data.get('order'))
  const num = (card: HTMLElement) => Number(card.dataset[sort])
  const visible = items.filter((card) => {
    card.hidden = !(kana(card.dataset.name!).includes(q) && (kind === 'all' || kind === card.dataset.kind))
    return !card.hidden
  })
  const order = sort === 'value' ? -1 : 1
  visible.sort((a, b) => order * (num(a) - num(b)))
  grid.append(...visible)
  document.querySelector('#count')!.textContent = visible.length + ' / ' + items.length + '種'
  document.querySelector<HTMLElement>('#empty')!.hidden = !!visible.length
}
form.hidden = false
form.addEventListener('submit', (e) => e.preventDefault())
form.addEventListener('input', applyFilters)
form.addEventListener('reset', () => requestAnimationFrame(applyFilters))
applyFilters()
export {}
